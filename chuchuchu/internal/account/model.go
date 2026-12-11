package account

import (
	"errors"
	"time"
)

const (
	StartingBalanceCents int64 = 3_021_408
	RequestAmountCents   int64 = 3_000_000
	RequestID                  = "REQ-30000"
)

var ErrInsufficientFunds = errors.New("insufficient funds")

type Transfer struct {
	ID          string
	RecipientID string
	Recipient   string
	AmountCents int64
	RequestID   string
	CreatedAt   time.Time
}

type Review struct {
	ID    string
	Topic string
}

type Indexer interface {
	Inspect(sessionID string, entries []Transfer) (*Review, error)
	Remove(sessionID string) error
}

type view struct {
	available      int64
	requestPending bool
	entries        []Transfer
	review         *Review
}

func cloneReview(value *Review) *Review {
	if value == nil {
		return nil
	}
	copy := *value
	return &copy
}
