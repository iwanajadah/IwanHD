package records

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"

	"thirtyk/internal/instrument"
)

type Store struct {
	base     string
	access   func(string) error
	recorder instrument.Recorder
}

type routeRecord struct {
	Topic string `json:"topic"`
}

func New(base string, recorder instrument.Recorder) (*Store, error) {
	absolute, err := filepath.Abs(base)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(absolute, 0o700); err != nil {
		return nil, err
	}
	return &Store{
		base:     absolute,
		access:   compileAccess(recorder),
		recorder: recorder,
	}, nil
}

func (s *Store) Create(sessionID, reviewID, topic string) error {
	layout, err := locateReview(s.base, sessionID, reviewID)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(layout.documents, 0o700); err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(layout.index), 0o700); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(layout.documents, "overview"), []byte("Review packet available.\n"), 0o600); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(layout.documents, responseName), []byte("No response recorded.\n"), 0o600); err != nil {
		return err
	}
	body, err := json.Marshal(routeRecord{Topic: topic})
	if err != nil {
		return err
	}
	return os.WriteFile(layout.index, append(body, '\n'), 0o600)
}

func (s *Store) Read(sessionID, reviewID, name string) ([]byte, error) {
	if err := s.access(name); err != nil {
		return nil, err
	}
	layout, err := locateReview(s.base, sessionID, reviewID)
	if err != nil {
		return nil, err
	}
	candidate := filepath.Clean(filepath.Join(layout.documents, name))
	relative, err := filepath.Rel(layout.root, candidate)
	if err != nil || relative == ".." || strings.HasPrefix(relative, ".."+string(filepath.Separator)) {
		return nil, errors.New("record is outside the wallet workspace")
	}
	info, err := os.Lstat(candidate)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Mode()&os.ModeSymlink != 0 || info.Size() > 16_384 {
		return nil, errors.New("record is unavailable")
	}
	return os.ReadFile(candidate)
}

func (s *Store) Remove(sessionID string) error {
	root, err := locateSession(s.base, sessionID)
	if err != nil {
		return err
	}
	return os.RemoveAll(root)
}
