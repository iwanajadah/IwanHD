package activity

import (
	"thirtyk/internal/account"
	"thirtyk/internal/reviewer"
)

type Feed struct {
	reviewer *reviewer.Manager
}

func New(source *reviewer.Manager) *Feed {
	return &Feed{reviewer: source}
}

func (f *Feed) Next(review account.Review) map[string]any {
	snapshot := f.reviewer.Snapshot(review)
	result := map[string]any{
		"kind":      snapshot.Kind,
		"review_id": snapshot.ReviewID,
		"topic":     snapshot.Topic,
		"state":     snapshot.State,
	}
	if snapshot.Message != "" {
		result["message"] = snapshot.Message
	}
	return result
}
