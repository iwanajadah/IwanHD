package account

import (
	"sync"

	"thirtyk/internal/ids"
)

type session struct {
	id             string
	mu             sync.Mutex
	available      int64
	requestPending bool
	entries        []Transfer
	review         *Review
	indexer        Indexer
}

type Store struct {
	mu       sync.Mutex
	sessions map[string]*session
	indexer  Indexer
}

func New(indexer Indexer) *Store {
	return &Store{sessions: make(map[string]*session), indexer: indexer}
}

func (s *Store) Open(candidate string) (*Wallet, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if candidate != "" {
		if session := s.sessions[candidate]; session != nil {
			return session.open(), false, nil
		}
	}
	session, err := s.newSession()
	if err != nil {
		return nil, false, err
	}
	s.sessions[session.id] = session
	return session.open(), true, nil
}

func (s *Store) Reset(previous *Wallet) (*Wallet, error) {
	s.mu.Lock()
	delete(s.sessions, previous.ID())
	replacement, err := s.newSession()
	if err != nil {
		s.mu.Unlock()
		return nil, err
	}
	s.sessions[replacement.id] = replacement
	s.mu.Unlock()
	_ = s.indexer.Remove(previous.ID())
	return replacement.open(), nil
}

func (s *Store) newSession() (*session, error) {
	id, err := ids.New("wallet", 16)
	if err != nil {
		return nil, err
	}
	return &session{
		id:             id,
		available:      StartingBalanceCents,
		requestPending: true,
		indexer:        s.indexer,
	}, nil
}

func (s *session) open() *Wallet {
	s.mu.Lock()
	defer s.mu.Unlock()
	return &Wallet{
		session: s,
		view: view{
			available:      s.available,
			requestPending: s.requestPending,
			entries:        append([]Transfer(nil), s.entries...),
			review:         cloneReview(s.review),
		},
	}
}
