package cases

import (
	"thirtyk/internal/account"
	"thirtyk/internal/ids"
	"thirtyk/internal/records"
)

type Index struct {
	records *records.Store
}

func New(records *records.Store) *Index {
	return &Index{records: records}
}

func (i *Index) Inspect(sessionID string, entries []account.Transfer) (*account.Review, error) {
	if evaluate(entries) < reviewScore {
		return nil, nil
	}

	reviewID, err := ids.New("review", 8)
	if err != nil {
		return nil, err
	}
	topic, err := ids.New("topic", 12)
	if err != nil {
		return nil, err
	}
	review := &account.Review{ID: reviewID, Topic: topic}
	if err := i.records.Create(sessionID, review.ID, review.Topic); err != nil {
		return nil, err
	}
	return review, nil
}

func (i *Index) Remove(sessionID string) error {
	return i.records.Remove(sessionID)
}
