package platform

import "time"

type deliveryPolicy struct {
	visitLimit time.Duration
	queueLimit int
}

func standardDeliveryPolicy() deliveryPolicy {
	return deliveryPolicy{
		visitLimit: 18 * time.Second,
		queueLimit: 4,
	}
}
