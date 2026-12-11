package account

func (s *session) settle(change settlement) (Transfer, *Review, int64, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	entries := append(append([]Transfer(nil), s.entries...), change.entry)
	review := cloneReview(s.review)
	if review == nil {
		var err error
		review, err = s.indexer.Inspect(s.id, entries)
		if err != nil {
			return Transfer{}, nil, 0, err
		}
	}

	s.available = change.available
	s.entries = entries
	if change.entry.RequestID != "" {
		s.requestPending = false
	}
	s.review = cloneReview(review)
	return change.entry, cloneReview(s.review), s.available, nil
}
