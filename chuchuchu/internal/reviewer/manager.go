package reviewer

import (
	"bytes"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"

	"thirtyk/internal/account"
	"thirtyk/internal/ids"
)

const (
	BankHost = "bank.test"
	MemoHost = "memo.test"
	HoldHost = "hold.test"

	pagePrefix   = "\npage="
	maxPageBytes = 8_192
)

var (
	ErrBusy        = errors.New("review queue is full")
	ErrInvalidPage = errors.New("review page is invalid")
)

type Config struct {
	BrowserPath  string
	ExtensionDir string
	Port         int
	Timeout      time.Duration
	QueueLimit   int
}

type Seed struct {
	Password string
	Proof    string
	VisitURL string
}

type Snapshot struct {
	Kind     string
	ReviewID string
	Topic    string
	State    string
	Message  string
}

type visit struct {
	review account.Review
	ticket string
	proof  string
	page   []byte
	done   chan struct{}
	once   sync.Once
	seeded bool
	state  string
}

type Manager struct {
	mu       sync.Mutex
	byTopic  map[string]*visit
	byTicket map[string]*visit
	queue    chan *visit
	config   Config
	notice   string
}

func New(config Config, notice string) (*Manager, error) {
	if config.BrowserPath == "" || config.ExtensionDir == "" {
		return nil, errors.New("browser configuration is incomplete")
	}
	if config.Port < 1 || config.Port > 65_535 {
		return nil, errors.New("browser service port is invalid")
	}
	if config.Timeout <= 0 || config.QueueLimit < 1 {
		return nil, errors.New("browser delivery policy is invalid")
	}
	manager := &Manager{
		byTopic:  make(map[string]*visit),
		byTicket: make(map[string]*visit),
		queue:    make(chan *visit, config.QueueLimit),
		config:   config,
		notice:   notice,
	}
	go manager.work()
	return manager, nil
}

func DecodePage(content []byte) ([]byte, error) {
	position := bytes.Index(content, []byte(pagePrefix))
	if position < 0 {
		return nil, ErrInvalidPage
	}
	encoded := strings.TrimSpace(string(content[position+len(pagePrefix):]))
	if encoded == "" {
		return nil, ErrInvalidPage
	}
	page, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil || len(page) == 0 || len(page) > maxPageBytes {
		return nil, ErrInvalidPage
	}
	return page, nil
}

func (m *Manager) Submit(review account.Review, content []byte) error {
	page, err := DecodePage(content)
	if err != nil {
		return err
	}

	m.mu.Lock()
	if current := m.byTopic[review.Topic]; current != nil {
		if current.state != "failed" {
			m.mu.Unlock()
			return nil
		}
		delete(m.byTicket, current.ticket)
		delete(m.byTopic, review.Topic)
	}
	ticket, err := ids.New("visit", 16)
	if err != nil {
		m.mu.Unlock()
		return err
	}
	proof, err := ids.New("proof", 16)
	if err != nil {
		m.mu.Unlock()
		return err
	}
	item := &visit{
		review: review,
		ticket: ticket,
		proof:  proof,
		page:   append([]byte(nil), page...),
		done:   make(chan struct{}),
		state:  "queued",
	}
	m.byTopic[review.Topic] = item
	m.byTicket[ticket] = item
	m.mu.Unlock()

	select {
	case m.queue <- item:
		return nil
	default:
		m.mu.Lock()
		delete(m.byTopic, review.Topic)
		delete(m.byTicket, ticket)
		m.mu.Unlock()
		return ErrBusy
	}
}

func (m *Manager) Seed(ticket string) (Seed, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	item := m.byTicket[ticket]
	if item == nil || item.state != "visiting" || item.seeded {
		return Seed{}, false
	}
	item.seeded = true
	return Seed{
		Password: m.notice,
		Proof:    item.proof,
		VisitURL: fmt.Sprintf("http://%s:%d/internal/visit/%s", MemoHost, m.config.Port, ticket),
	}, true
}

func (m *Manager) Page(ticket string) ([]byte, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	item := m.byTicket[ticket]
	if item == nil || item.state != "visiting" {
		return nil, false
	}
	return append([]byte(nil), item.page...), true
}

func (m *Manager) Complete(ticket, proof string) bool {
	m.mu.Lock()
	item := m.byTicket[ticket]
	if item == nil || item.state != "visiting" || subtle.ConstantTimeCompare([]byte(item.proof), []byte(proof)) != 1 {
		m.mu.Unlock()
		return false
	}
	item.state = "completed"
	m.mu.Unlock()
	item.once.Do(func() { close(item.done) })
	return true
}

func (m *Manager) Snapshot(review account.Review) Snapshot {
	m.mu.Lock()
	defer m.mu.Unlock()
	result := Snapshot{
		Kind:     "activity.current",
		ReviewID: review.ID,
		Topic:    review.Topic,
		State:    "waiting",
	}
	item := m.byTopic[review.Topic]
	if item == nil || item.review.ID != review.ID {
		return result
	}
	if item.state == "completed" {
		result.Kind = "review.completed"
		result.State = "complete"
		result.Message = m.notice
		return result
	}
	result.State = item.state
	return result
}

func (m *Manager) Remove(topic string) {
	m.mu.Lock()
	item := m.byTopic[topic]
	if item != nil {
		delete(m.byTopic, topic)
		delete(m.byTicket, item.ticket)
		item.state = "expired"
	}
	m.mu.Unlock()
	if item != nil {
		item.once.Do(func() { close(item.done) })
	}
}

func (m *Manager) work() {
	for item := range m.queue {
		m.run(item)
	}
}

func (m *Manager) run(item *visit) {
	m.mu.Lock()
	if item.state != "queued" {
		m.mu.Unlock()
		return
	}
	item.state = "visiting"
	m.mu.Unlock()

	profile, err := os.MkdirTemp("", "thirtyk-browser-")
	if err != nil {
		m.fail(item)
		return
	}
	defer os.RemoveAll(profile)

	extensionDir, err := materializeExtension(profile, m.config.ExtensionDir)
	if err != nil {
		m.fail(item)
		return
	}

	seedURL := fmt.Sprintf("http://%s:%d/internal/seed/%s", BankHost, m.config.Port, item.ticket)
	resolverRules := fmt.Sprintf(
		"MAP %s 127.0.0.1, MAP %s 127.0.0.1, MAP %s 127.0.0.1",
		BankHost,
		MemoHost,
		HoldHost,
	)
	arguments := []string{
		"--headless=new",
		"--no-sandbox",
		"--disable-dev-shm-usage",
		"--disable-gpu",
		"--disable-background-networking",
		"--disable-component-update",
		"--disable-default-apps",
		"--disable-sync",
		"--metrics-recording-only",
		"--no-default-browser-check",
		"--no-first-run",
		"--password-store=basic",
		"--use-mock-keychain",
		"--user-data-dir=" + filepath.Join(profile, "data"),
		"--disable-extensions-except=" + extensionDir,
		"--load-extension=" + extensionDir,
		"--host-resolver-rules=" + resolverRules,
		seedURL,
	}
	command := exec.Command(m.config.BrowserPath, arguments...)
	command.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	if err := command.Start(); err != nil {
		m.fail(item)
		return
	}

	exited := make(chan error, 1)
	go func() { exited <- command.Wait() }()
	timer := time.NewTimer(m.config.Timeout)
	defer timer.Stop()

	select {
	case <-item.done:
	case <-timer.C:
		m.fail(item)
	case <-exited:
		m.fail(item)
		_ = syscall.Kill(-command.Process.Pid, syscall.SIGKILL)
		return
	}

	_ = syscall.Kill(-command.Process.Pid, syscall.SIGKILL)
	select {
	case <-exited:
	case <-time.After(2 * time.Second):
	}
}

func (m *Manager) fail(item *visit) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if item.state == "visiting" || item.state == "queued" {
		item.state = "failed"
	}
}

func materializeExtension(profile, source string) (string, error) {
	destination := filepath.Join(profile, "extension")
	if err := os.MkdirAll(destination, 0o700); err != nil {
		return "", err
	}
	files := map[string]string{
		"extension.json": "manifest.json",
		"background.js":  "background.js",
		"content.js":     "content.js",
		"autofill.html":  "autofill.html",
		"autofill.js":    "autofill.js",
	}
	for input, output := range files {
		body, err := os.ReadFile(filepath.Join(source, input))
		if err != nil {
			return "", err
		}
		if err := os.WriteFile(filepath.Join(destination, output), body, 0o600); err != nil {
			return "", err
		}
	}
	return destination, nil
}
