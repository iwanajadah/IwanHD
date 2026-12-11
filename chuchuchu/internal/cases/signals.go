package cases

import (
	"fmt"

	"thirtyk/internal/account"
)

const (
	referenceWeight = 30
	exposureWeight  = 10
	reviewScore     = 200
)

func evaluate(entries []account.Transfer) int {
	references := make(map[string]int)
	var requestedTotal int64
	score := 0
	for _, entry := range entries {
		if entry.RequestID == "" {
			continue
		}
		key := fmt.Sprintf("%s\x00%s\x00%d", entry.RequestID, entry.RecipientID, entry.AmountCents)
		if references[key] > 0 {
			score += referenceWeight
		}
		references[key]++
		requestedTotal += entry.AmountCents
	}
	if requestedTotal > account.StartingBalanceCents {
		score += exposureWeight
	}
	return score
}
