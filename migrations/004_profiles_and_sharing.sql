-- Keep legacy data private until an operator verifies and assigns its owner.
ALTER TABLE borrowers
    ADD COLUMN owner_id UUID REFERENCES app_users(id) ON DELETE RESTRICT,
    ADD COLUMN profile_type TEXT NOT NULL DEFAULT 'individual'
        CHECK (profile_type IN ('individual', 'business'));

CREATE INDEX borrowers_owner_idx ON borrowers (owner_id);

ALTER TABLE transactions
    ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'
        CHECK (source IN ('manual', 'bank', 'mobile_money', 'regular_payments')),
    ADD COLUMN source_reference TEXT,
    ADD CONSTRAINT transactions_source_reference_check CHECK (
        (source = 'manual' AND source_reference IS NULL)
        OR (source <> 'manual' AND source_reference IS NOT NULL
            AND length(trim(source_reference)) BETWEEN 1 AND 120)
    ),
    ADD CONSTRAINT transactions_source_reference_key UNIQUE (borrower_id, source, source_reference);

-- Consent covers only the selected lender and sources. Legacy global consent
-- cannot authorize access through this table.
CREATE TABLE profile_shares (
    borrower_id INTEGER NOT NULL REFERENCES borrowers(id) ON DELETE CASCADE,
    lender_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    sources TEXT[] NOT NULL CHECK (
        cardinality(sources) BETWEEN 1 AND 4 AND array_position(sources, NULL) IS NULL
        AND sources <@ ARRAY['manual', 'bank', 'mobile_money', 'regular_payments']::TEXT[]
    ),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (borrower_id, lender_id)
);

CREATE INDEX profile_shares_lender_idx ON profile_shares(lender_id);
