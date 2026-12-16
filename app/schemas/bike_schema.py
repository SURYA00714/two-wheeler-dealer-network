"""Marshmallow schemas for BikeModel, Bike, and BikePhoto."""

from marshmallow import Schema, fields, validate


def mask_serial(value: str | None) -> str | None:
    """Mask chassis/engine numbers for non-owning dealers."""
    if not value:
        return value
    if len(value) <= 4:
        return "****"
    return "*" * (len(value) - 4) + value[-4:]


class BikeModelCreateSchema(Schema):
    manufacturer = fields.Str(required=True, validate=validate.Length(min=2, max=100))
    model_name = fields.Str(required=True, validate=validate.Length(min=1, max=120))
    category = fields.Str(
        load_default="MOTORCYCLE",
        validate=validate.OneOf(["MOTORCYCLE", "SCOOTER", "ELECTRIC_TWO_WHEELER"]),
    )
    engine_capacity = fields.Int(required=True, validate=validate.Range(min=0, max=2500))
    specifications = fields.Dict(required=False, allow_none=True)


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
    bike_name = fields.Str(required=False, allow_none=True, validate=validate.Length(max=160))
    variant = fields.Str(required=True, validate=validate.Length(min=1, max=100))
    colour = fields.Str(required=True, validate=validate.Length(min=2, max=60))
    manufacturing_year = fields.Int(required=True, validate=validate.Range(min=1980, max=2100))
    emission_standard = fields.Str(required=False, load_default="BS6", validate=validate.Length(min=2, max=20))
    chassis_number = fields.Str(required=True, validate=validate.Length(min=5, max=50))
    engine_number = fields.Str(required=True, validate=validate.Length(min=5, max=50))
    listing_price = fields.Decimal(required=True, as_string=True, validate=validate.Range(min=1))
    description = fields.Str(required=False, allow_none=True, validate=validate.Length(max=2000))
    is_draft = fields.Bool(required=False, load_default=False)


class BikeUpdateSchema(Schema):
    bike_name = fields.Str(allow_none=True, validate=validate.Length(max=160))
    variant = fields.Str(validate=validate.Length(min=1, max=100))
    colour = fields.Str(validate=validate.Length(min=2, max=60))
    manufacturing_year = fields.Int(validate=validate.Range(min=1980, max=2100))
    emission_standard = fields.Str(validate=validate.Length(min=2, max=20))
    listing_price = fields.Decimal(as_string=True, validate=validate.Range(min=1))
    availability_status = fields.Str(validate=validate.OneOf(["DRAFT", "AVAILABLE", "SOLD_OR_REMOVED"]))
    description = fields.Str(allow_none=True, validate=validate.Length(max=2000))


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
    listing_price = fields.Decimal(as_string=True)
    availability_status = fields.Str()
    description = fields.Str(allow_none=True)
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)
    model = fields.Nested(BikeModelSchema)
    dealer = fields.Nested(DealerSummarySchema)
    photos = fields.Nested(BikePhotoSchema, many=True)


class BikePrivateSchema(BikePublicSchema):
    chassis_number = fields.Str()
    engine_number = fields.Str()
