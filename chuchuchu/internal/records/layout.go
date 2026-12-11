package records

import (
	"errors"
	"fmt"
	"path/filepath"
	"regexp"
)

var sessionPattern = regexp.MustCompile(`\Awallet_[a-f0-9]{32}\z`)
var reviewPattern = regexp.MustCompile(`\Areview_([a-f0-9]{16})\z`)

type reviewLayout struct {
	root      string
	documents string
	index     string
}

func locateReview(base, sessionID, reviewID string) (reviewLayout, error) {
	root, err := locateSession(base, sessionID)
	if err != nil {
		return reviewLayout{}, err
	}
	if !reviewPattern.MatchString(reviewID) {
		return reviewLayout{}, errors.New("invalid review identifier")
	}
	bucket, err := Bucket(reviewID)
	if err != nil {
		return reviewLayout{}, err
	}
	return reviewLayout{
		root:      root,
		documents: filepath.Join(root, "reviews", reviewID, "documents"),
		index:     filepath.Join(root, "index", bucket, reviewID),
	}, nil
}

func locateSession(base, sessionID string) (string, error) {
	if !sessionPattern.MatchString(sessionID) {
		return "", fmt.Errorf("invalid session identifier")
	}
	return filepath.Join(base, sessionID), nil
}

func Bucket(reviewID string) (string, error) {
	match := reviewPattern.FindStringSubmatch(reviewID)
	if match == nil {
		return "", errors.New("invalid review identifier")
	}
	return match[1][:2], nil
}
