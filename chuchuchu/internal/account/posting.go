package account

import (
	"time"

	"thirtyk/internal/ids"
)

type Posting struct {
	session *session
	change  settlement
}

type settlement struct {
	available int64
	entry     Transfer
}

func (w *Wallet) Prepare(recipientID, recipient string, amount int64, requestID string) (*Posting, error) {
	if w.view.available < amount {
		return nil, ErrInsufficientFunds
	}
	transferID, err := ids.New("txn", 8)
	if err != nil {
		return nil, err
	}
	return &Posting{
		session: w.session,
		change: settlement{
			available: w.view.available - amount,
			entry: Transfer{
				ID:          transferID,
				RecipientID: recipientID,
				Recipient:   recipient,
				AmountCents: amount,
				RequestID:   requestID,
				CreatedAt:   time.Now(),
			},
		},
	}, nil
}

func (p *Posting) Commit() (Transfer, *Review, int64, error) {
	return p.session.settle(p.change)
}
