"""Marshmallow schemas for dealer profiles and directory."""

from marshmallow import Schema, fields, validate


class DealerPrivateSchema(Schema):
    id = fields.Int(dump_only=True)
    dealer_id = fields.Str(dump_only=True)
    dealership_name = fields.Str()
    owner_name = fields.Str()
    email = fields.Email()
    phone = fields.Str()
    address = fields.Str()
    city = fields.Str()
    state = fields.Str()
    postal_code = fields.Str()
    latitude = fields.Float(allow_none=True)
    longitude = fields.Float(allow_none=True)
    role = fields.Str()
    verification_status = fields.Str()
    account_status = fields.Str()
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)


class DealerPublicSchema(Schema):
    id = fields.Int(dump_only=True)
    dealer_id = fields.Str(dump_only=True)
    dealership_name = fields.Str()
    city = fields.Str()
    state = fields.Str()
    postal_code = fields.Str()
    latitude = fields.Float(allow_none=True)
    longitude = fields.Float(allow_none=True)
    verification_status = fields.Str()
    phone = fields.Str()
    email = fields.Email()


class DealerUpdateSchema(Schema):
    dealership_name = fields.Str(validate=validate.Length(min=2, max=150))
    owner_name = fields.Str(validate=validate.Length(min=2, max=120))
    phone = fields.Str(validate=validate.Length(min=7, max=30))
    address = fields.Str(validate=validate.Length(min=3, max=255))
    city = fields.Str(validate=validate.Length(min=2, max=100))
    state = fields.Str(validate=validate.Length(min=2, max=100))
    postal_code = fields.Str(validate=validate.Length(min=3, max=20))
    latitude = fields.Float(allow_none=True, validate=validate.Range(min=-90, max=90))
    longitude = fields.Float(allow_none=True, validate=validate.Range(min=-180, max=180))


class AdminVerifySchema(Schema):
    decision = fields.Str(required=True, validate=validate.OneOf(["VERIFIED", "REJECTED"]))
    notes = fields.Str(required=False, allow_none=True, validate=validate.Length(max=500))


class AdminSuspendSchema(Schema):
    account_status = fields.Str(required=True, validate=validate.OneOf(["ACTIVE", "SUSPENDED"]))
    reason = fields.Str(required=False, allow_none=True, validate=validate.Length(max=500))
