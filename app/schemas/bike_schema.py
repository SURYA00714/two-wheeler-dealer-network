"""Marshmallow schemas for BikeModel, Bike, and BikePhoto."""

from marshmallow import Schema, ValidationError, fields, pre_load, validate, validates_schema
from app.utils.validators import (
    validate_alpha_text,
    validate_colour,
    validate_model_year,
    validate_phone,
    validate_registration_number,
    validate_serial_number,
)


def _blank_to_none(data: dict, keys: tuple[str, ...]) -> dict:
    if not isinstance(data, dict):
        return data
    cleaned = dict(data)
    for k in keys:
        if k in cleaned and isinstance(cleaned[k], str) and not cleaned[k].strip():
            cleaned[k] = None
    return cleaned


def mask_serial(value: str | None) -> str | None:
    """Mask chassis/engine numbers for non-owning dealers."""
    if not value:
        return value
    if len(value) <= 4:
        return "****"
    return "*" * (len(value) - 4) + value[-4:]


class BikeModelCreateSchema(Schema):
    manufacturer = fields.Str(required=True, validate=[validate.Length(min=2, max=100), lambda v: validate_alpha_text(v, "Manufacturer")])
    model_name = fields.Str(required=True, validate=[validate.Length(min=1, max=120), lambda v: validate_alpha_text(v, "Model name")])
    category = fields.Str(
        load_default="MOTORCYCLE",
        validate=validate.OneOf(["MOTORCYCLE", "SCOOTER", "ELECTRIC_TWO_WHEELER"]),
    )
    engine_capacity = fields.Int(required=True, validate=validate.Range(min=0, max=2500))
    specifications = fields.Dict(required=False, allow_none=True)

    @validates_schema
    def _validate_engine_for_category(self, data, **_kwargs):
        cat = data.get("category", "MOTORCYCLE")
        cc = data.get("engine_capacity", 0)
        if cat != "ELECTRIC_TWO_WHEELER" and cc < 49:
            raise ValidationError({"engine_capacity": ["Engine capacity must be at least 49cc for fuel two-wheelers."]})


class BikeModelSchema(Schema):
    id = fields.Int(dump_only=True)
    manufacturer = fields.Str()
    model_name = fields.Str()
    category = fields.Str()
    engine_capacity = fields.Int()
    specifications = fields.Dict(allow_none=True)
    created_at = fields.DateTime(dump_only=True)


class BikePhotoSchema(Schema):
    id = fields.Int(dump_only=True)
    bike_id = fields.Int(dump_only=True)
    image_url = fields.Str()
    image_side = fields.Str()
    image_type = fields.Str()
    uploaded_at = fields.DateTime(dump_only=True)


class BikeCreateSchema(Schema):
    model_id = fields.Int(required=True)
    bike_name = fields.Str(required=False, allow_none=True, validate=validate.Length(min=2, max=160))
    variant = fields.Str(required=True, validate=validate.Length(min=1, max=100))
    colour = fields.Str(required=True, validate=validate_colour)
    manufacturing_year = fields.Int(required=True, validate=validate_model_year)
    emission_standard = fields.Str(
        required=False,
        load_default="BS6",
        validate=validate.OneOf(["BS3", "BS4", "BS6", "EV"]),
    )
    chassis_number = fields.Str(required=False, allow_none=True, validate=lambda v: validate_serial_number(v, "Chassis number"))
    engine_number = fields.Str(required=False, allow_none=True, validate=lambda v: validate_serial_number(v, "Engine number"))
    registration_number = fields.Str(required=False, allow_none=True, validate=validate_registration_number)
    contact_phone = fields.Str(required=False, allow_none=True, validate=validate_phone)
    listing_price = fields.Decimal(required=True, as_string=True, validate=validate.Range(min=1, max=50000000))
    description = fields.Str(required=False, allow_none=True, validate=validate.Length(max=2000))
    is_draft = fields.Bool(required=False, load_default=False)

    @pre_load
    def _normalize_blanks(self, data, **_kwargs):
        return _blank_to_none(
            data, ("bike_name", "chassis_number", "engine_number", "registration_number", "contact_phone", "description")
        )


class BikeUpdateSchema(Schema):
    model_id = fields.Int()
    bike_name = fields.Str(allow_none=True, validate=validate.Length(min=2, max=160))
    variant = fields.Str(validate=validate.Length(min=1, max=100))
    colour = fields.Str(validate=validate_colour)
    manufacturing_year = fields.Int(validate=validate_model_year)
    emission_standard = fields.Str(validate=validate.OneOf(["BS3", "BS4", "BS6", "EV"]))
    chassis_number = fields.Str(allow_none=True, validate=lambda v: validate_serial_number(v, "Chassis number"))
    engine_number = fields.Str(allow_none=True, validate=lambda v: validate_serial_number(v, "Engine number"))
    registration_number = fields.Str(allow_none=True, validate=validate_registration_number)
    contact_phone = fields.Str(allow_none=True, validate=validate_phone)
    listing_price = fields.Decimal(as_string=True, validate=validate.Range(min=1, max=50000000))
    availability_status = fields.Str(validate=validate.OneOf(["DRAFT", "AVAILABLE", "SOLD_OR_REMOVED"]))
    description = fields.Str(allow_none=True, validate=validate.Length(max=2000))

    @pre_load
    def _normalize_blanks(self, data, **_kwargs):
        return _blank_to_none(
            data, ("bike_name", "chassis_number", "engine_number", "registration_number", "contact_phone", "description")
        )


class DealerSummarySchema(Schema):
    id = fields.Int()
    dealer_id = fields.Str()
    dealership_name = fields.Str()
    city = fields.Str()
    state = fields.Str()
    phone = fields.Str()


class BikePublicSchema(Schema):
    id = fields.Int(dump_only=True)
    dealer_id = fields.Int()
    model_id = fields.Int()
    bike_name = fields.Str(allow_none=True)
    variant = fields.Str()
    colour = fields.Str()
    manufacturing_year = fields.Int()
    emission_standard = fields.Str()
    chassis_number = fields.Function(lambda obj: mask_serial(obj.chassis_number))
    engine_number = fields.Function(lambda obj: mask_serial(obj.engine_number))
    registration_number = fields.Function(lambda obj: mask_serial(obj.registration_number))
    contact_phone = fields.Str(allow_none=True)
    listing_price = fields.Decimal(as_string=True)
    availability_status = fields.Str()
    description = fields.Str(allow_none=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
    model = fields.Nested(BikeModelSchema)
    dealer = fields.Nested(DealerSummarySchema)
    photos = fields.Nested(BikePhotoSchema, many=True)


class BikePrivateSchema(BikePublicSchema):
    chassis_number = fields.Str(allow_none=True)
    engine_number = fields.Str(allow_none=True)
    registration_number = fields.Str(allow_none=True)
