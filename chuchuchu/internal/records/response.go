package records

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"thirtyk/internal/instrument"
)

const responseName = "response"

var elementStart = regexp.MustCompile(`<(/)?\w+`)

func NormalizeResponse(value string) string {
	value = strings.ReplaceAll(value, "&lt;", "<")
	value = strings.ReplaceAll(value, "&gt;", ">")
	return elementStart.ReplaceAllString(value, "")
}

func ResponseComplete(content []byte, topic string) bool {
	marker := []byte("<approved topic=" + topic + ">")
	return bytes.Contains(content, marker)
}

func (s *Store) ReplaceResponse(sessionID, reviewID, content string) error {
	layout, err := locateReview(s.base, sessionID, reviewID)
	if err != nil {
		return err
	}
	path := filepath.Join(layout.documents, responseName)
	file, err := os.OpenFile(path, os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	defer file.Close()

	startedAt := time.Now()
	s.recorder.Record(instrument.Observation{
		Name:      "review.response:" + reviewID,
		StartedAt: startedAt,
		Elapsed:   time.Since(startedAt),
	})
	_, err = file.WriteString(content)
	return err
}

func (s *Store) Response(sessionID, reviewID string) ([]byte, error) {
	layout, err := locateReview(s.base, sessionID, reviewID)
	if err != nil {
		return nil, err
	}
	path := filepath.Join(layout.documents, responseName)
	info, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Mode()&os.ModeSymlink != 0 || info.Size() > 16_384 {
		return nil, errors.New("response is unavailable")
	}
	return os.ReadFile(path)
}
