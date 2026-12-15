"""Marshmallow schemas for authentication endpoints."""

from marshmallow import Schema, fields, validate


class RegisterSchema(Schema):
    dealership_name = fields.Str(required=True, validate=validate.Length(min=2, max=150))
    owner_name = fields.Str(required=True, validate=validate.Length(min=2, max=120))
    email = fields.Email(required=True, validate=validate.Length(max=180))
    phone = fields.Str(required=True, validate=validate.Length(min=7, max=30))
    password = fields.Str(required=True, load_only=True, validate=validate.Length(min=8, max=128))
    address = fields.Str(required=True, validate=validate.Length(min=3, max=255))
    city = fields.Str(required=True, validate=validate.Length(min=2, max=100))
    state = fields.Str(required=True, validate=validate.Length(min=2, max=100))
    postal_code = fields.Str(required=True, validate=validate.Length(min=3, max=20))
    latitude = fields.Float(required=False, allow_none=True, validate=validate.Range(min=-90, max=90))
    longitude = fields.Float(required=False, allow_none=True, validate=validate.Range(min=-180, max=180))


class LoginSchema(Schema):
    dealer_id = fields.Str(required=True, validate=validate.Length(min=3, max=20))
    password = fields.Str(required=True, load_only=True)


class RefreshSchema(Schema):
    refresh_token = fields.Str(required=False, load_only=True)
