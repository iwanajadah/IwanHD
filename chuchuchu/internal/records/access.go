package records

import (
	"errors"
	"path/filepath"
	"strings"
	"unicode/utf8"

	"thirtyk/internal/instrument"
)

var ErrDenied = errors.New("record name denied")

type nameRule = instrument.Check[string]

func compileAccess(recorder instrument.Recorder) func(string) error {
	return instrument.Measured(
		all(requireName, requireBaseName, limitName),
		func(name string) string { return "review.file:" + name },
		recorder,
	)
}

func all(rules ...nameRule) nameRule {
	return func(name string) error {
		for _, rule := range rules {
			if err := rule(name); err != nil {
				return err
			}
		}
		return nil
	}
}

func requireName(name string) error {
	if name == "" {
		return ErrDenied
	}
	return nil
}

func requireBaseName(name string) error {
	if filepath.Base(name) != name || strings.ContainsAny(name, `/\\`) || strings.HasPrefix(name, ".") {
		return ErrDenied
	}
	return nil
}

func limitName(name string) error {
	if !utf8.ValidString(name) || utf8.RuneCountInString(name) > 64 {
		return ErrDenied
	}
	return nil
}
