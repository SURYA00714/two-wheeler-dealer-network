"""Marshmallow schemas for inter-dealer transfer requests and history."""

from marshmallow import Schema, fields, validate
from app.schemas.bike_schema import BikePublicSchema, DealerSummarySchema


class TransferCreateSchema(Schema):
    bike_id = fields.Int(required=True)
    proposed_price = fields.Decimal(required=True, as_string=True, validate=validate.Range(min=1))
    request_notes = fields.Str(required=False, allow_none=True, validate=validate.Length(max=1000))


class TransferNotesSchema(Schema):
    notes = fields.Str(required=False, allow_none=True, validate=validate.Length(max=1000))


class TransferHistorySchema(Schema):
    id = fields.Int(dump_only=True)
    transfer_id = fields.Int()
    previous_status = fields.Str(allow_none=True)
    new_status = fields.Str()
    changed_by = fields.Int()
    notes = fields.Str(allow_none=True)
    timestamp = fields.DateTime(dump_only=True)


class TransferRequestSchema(Schema):
    id = fields.Int(dump_only=True)
    source_dealer_id = fields.Int()
    destination_dealer_id = fields.Int()
    bike_id = fields.Int()
    proposed_price = fields.Decimal(as_string=True)
    status = fields.Str()
    request_notes = fields.Str(allow_none=True)
    approval_notes = fields.Str(allow_none=True)
    created_at = fields.DateTime(dump_only=True)
    approved_at = fields.DateTime(allow_none=True)
    dispatched_at = fields.DateTime(allow_none=True)
    received_at = fields.DateTime(allow_none=True)
    source_dealer = fields.Nested(DealerSummarySchema)
    destination_dealer = fields.Nested(DealerSummarySchema)
    bike = fields.Nested(BikePublicSchema)
    history = fields.Nested(TransferHistorySchema, many=True)
