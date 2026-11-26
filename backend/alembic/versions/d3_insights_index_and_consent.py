"""Index for customer insights and a per-channel marketing consent record."""

import sqlalchemy as sa

from alembic import op

revision = "d3_insights_consent"
down_revision = "cc5456b01d6d"
branch_labels = None
depends_on = None


def upgrade():
    op.create_index(
        "ix_sales_merchant_customer_created",
        "sales",
        ["merchant_id", "customer_id", "created_at"],
    )
    op.create_table(
        "marketing_consents",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("merchant_id", sa.Uuid(), sa.ForeignKey("merchants.id"), nullable=False),
        sa.Column("customer_id", sa.Uuid(), nullable=False),
        sa.Column("channel", sa.String(12), nullable=False),
        sa.Column("status", sa.String(8), nullable=False),
        sa.Column("notice_version", sa.String(24), nullable=False),
        sa.Column("source", sa.String(24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["merchant_id", "customer_id"], ["customers.merchant_id", "customers.id"]
        ),
        sa.CheckConstraint("channel IN ('EMAIL','SMS','WHATSAPP')"),
        sa.CheckConstraint("status IN ('GRANTED','REVOKED')"),
    )
    op.create_index(
        "ix_marketing_consents_lookup",
        "marketing_consents",
        ["merchant_id", "customer_id", "channel", "created_at"],
    )
    op.execute(
        "CREATE TRIGGER immutable_marketing_consents BEFORE UPDATE OR DELETE ON marketing_consents "
        "FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation()"
    )


def downgrade():
    op.drop_index("ix_marketing_consents_lookup", table_name="marketing_consents")
    op.drop_table("marketing_consents")
    op.drop_index("ix_sales_merchant_customer_created", table_name="sales")
