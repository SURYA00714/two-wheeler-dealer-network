"""Marshmallow schemas for inter-dealer inquiries."""

from marshmallow import Schema, fields, validate
from app.schemas.bike_schema import DealerSummarySchema


class InquiryCreateSchema(Schema):
    bike_id = fields.Int(required=True)
    message = fields.Str(required=True, validate=validate.Length(min=3, max=2000))


class InquiryRespondSchema(Schema):
    action = fields.Str(required=True, validate=validate.OneOf(["REPLY", "ACCEPT", "REJECT", "CLOSE"]))
    reply_message = fields.Str(required=False, allow_none=True, validate=validate.Length(max=2000))


class InquirySchema(Schema):
    id = fields.Int(dump_only=True)
    requesting_dealer_id = fields.Int()
    supplying_dealer_id = fields.Int()
    bike_id = fields.Int()
    message = fields.Str()
    reply_message = fields.Str(allow_none=True)
    status = fields.Str()
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
    requesting_dealer = fields.Nested(DealerSummarySchema)
    supplying_dealer = fields.Nested(DealerSummarySchema)
