CREATE TABLE IF NOT EXISTS borrowers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL CHECK (length(trim(full_name)) > 0),
    email TEXT,
    sharing_consent BOOLEAN NOT NULL DEFAULT FALSE,
    consent_updated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    borrower_id UUID NOT NULL REFERENCES borrowers(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('income', 'bill', 'expense')),
    amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
    category TEXT NOT NULL CHECK (length(trim(category)) > 0),
    occurred_on DATE NOT NULL,
    bill_paid_on_time BOOLEAN,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (
        (type = 'bill' AND bill_paid_on_time IS NOT NULL)
        OR (type <> 'bill' AND bill_paid_on_time IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS transactions_borrower_date_idx
    ON transactions (borrower_id, occurred_on);
