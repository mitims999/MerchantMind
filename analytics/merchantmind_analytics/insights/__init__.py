"""Explainable customer insights: segments, churn and a payment-behaviour indicator.

Pure functions with no database or web dependency. Every threshold is a documented starting
policy value (see docs/analytics-methodology.md), not a validated prediction.
"""

from .churn import churn_risk, merchant_slowdown
from .payment_behavior import credit_warning, payment_behavior_indicator
from .segments import segment_customers

__all__ = [
    "churn_risk",
    "credit_warning",
    "merchant_slowdown",
    "payment_behavior_indicator",
    "segment_customers",
]
