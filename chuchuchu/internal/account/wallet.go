package account

type Wallet struct {
	session *session
	view    view
}

func (w *Wallet) ID() string {
	return w.session.id
}

func (w *Wallet) RequestOpen() bool {
	return w.view.requestPending
}

func (w *Wallet) View() (int64, bool, []Transfer, *Review) {
	return w.view.available, w.view.requestPending, append([]Transfer(nil), w.view.entries...), cloneReview(w.view.review)
}

func (w *Wallet) Review(reviewID string) (*Review, bool) {
	s := w.session
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.review == nil || s.review.ID != reviewID {
		return nil, false
	}
	return cloneReview(s.review), true
}

func (w *Wallet) Topic(topic string) (*Review, bool) {
	s := w.session
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.review == nil || s.review.Topic != topic {
		return nil, false
	}
	return cloneReview(s.review), true
}
