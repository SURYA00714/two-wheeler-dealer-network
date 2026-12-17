"""Inventory service: bike models, individual physical bikes, search, and photos."""

from decimal import Decimal
from sqlalchemy import or_, select
from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationFailedError
from app.extensions import db
from app.models.bike import Bike
from app.models.bike_model import BikeModel
from app.models.bike_photo import BikePhoto
from app.models.dealer import Dealer
from app.models.inventory_history import InventoryHistory
from app.services.audit_service import record_audit
from app.services.image_service import upload_vehicle_image
from app.utils.pagination import paginate_select

VALID_IMAGE_TYPES = {"PRIMARY", "SIDE", "ODOMETER", "DOCUMENT", "OTHER"}
REQUIRED_IMAGE_SIDES = {"FRONT", "BACK", "LEFT", "RIGHT"}


def create_bike_model(data: dict, actor_id: int) -> BikeModel:
    """Create a BikeModel catalog entry."""
    mfg = data["manufacturer"].strip()
    name = data["model_name"].strip()
    cc = data["engine_capacity"]
    existing = db.session.scalar(
        select(BikeModel).where(
            BikeModel.manufacturer == mfg,
            BikeModel.model_name == name,
            BikeModel.engine_capacity == cc,
        )
    )
    if existing is not None:
        raise ConflictError("This bike model specification already exists.")

    model = BikeModel(
        manufacturer=mfg,
        model_name=name,
        category=data.get("category", "MOTORCYCLE"),
        engine_capacity=cc,
        specifications=data.get("specifications"),
    )
    db.session.add(model)
    db.session.flush()
    record_audit("BIKE_MODEL_CREATED", "BikeModel", model.id, actor_id=actor_id)
    db.session.commit()
    return model


def list_bike_models(q: str | None, page: int, per_page: int):
    """List bike models with optional search."""
    stmt = select(BikeModel)
    if q:
        like_q = f"%{q.strip()}%"
        stmt = stmt.where(or_(BikeModel.manufacturer.ilike(like_q), BikeModel.model_name.ilike(like_q)))
    stmt = stmt.order_by(BikeModel.manufacturer.asc(), BikeModel.model_name.asc())
    return paginate_select(stmt, page, per_page)


def _check_unique_identifiers(
    chassis: str | None,
    engine: str | None,
    reg_no: str | None,
    exclude_bike_id: int | None = None,
) -> None:
    """Ensure chassis, engine, and registration numbers are unique across all physical bikes."""
    dup_filters = []
    if chassis:
        dup_filters.append(Bike.chassis_number == chassis)
    if engine:
        dup_filters.append(Bike.engine_number == engine)
    if reg_no:
        dup_filters.append(Bike.registration_number == reg_no)
    if not dup_filters:
        return
    stmt = select(Bike).where(or_(*dup_filters))
    if exclude_bike_id is not None:
        stmt = stmt.where(Bike.id != exclude_bike_id)
    if db.session.scalar(stmt) is not None:
        raise ConflictError("A vehicle with this chassis, engine, or registration number already exists.")


def create_bike(dealer: Dealer, data: dict) -> Bike:
    """Register a physical motorcycle/scooter unit in the dealer's inventory."""
    model = db.session.get(BikeModel, data["model_id"])
    if model is None:
        raise NotFoundError("BikeModel not found.")

    raw_chassis = data.get("chassis_number")
    raw_engine = data.get("engine_number")
    raw_reg = data.get("registration_number")
    chassis = raw_chassis.strip().upper() if raw_chassis else None
    engine = raw_engine.strip().upper() if raw_engine else None
    reg_no = raw_reg.strip().upper() if raw_reg else None

    _check_unique_identifiers(chassis, engine, reg_no)

    initial_status = "DRAFT" if data.get("is_draft") else "AVAILABLE"
    bike = Bike(
        dealer_id=dealer.id,
        model_id=model.id,
        bike_name=(data.get("bike_name") or f"{model.manufacturer} {model.model_name}").strip(),
        variant=data["variant"].strip(),
        colour=data["colour"].strip(),
        manufacturing_year=data["manufacturing_year"],
        emission_standard=data.get("emission_standard", "BS6").strip().upper(),
        chassis_number=chassis,
        engine_number=engine,
        registration_number=reg_no,
        contact_phone=(data.get("contact_phone") or dealer.phone).strip(),
        listing_price=Decimal(str(data["listing_price"])),
        availability_status=initial_status,
        description=data.get("description"),
    )
    db.session.add(bike)
    db.session.flush()
    db.session.add(
        InventoryHistory(
            bike_id=bike.id,
            dealer_id=dealer.id,
            previous_status=None,
            new_status=initial_status,
        )
    )
    record_audit("BIKE_CREATED", "Bike", bike.id, actor_id=dealer.id, metadata={"model_id": model.id})
    db.session.commit()
    return bike


def get_bike(bike_id: int) -> Bike:
    bike = db.session.get(Bike, bike_id)
    if bike is None:
        raise NotFoundError("Vehicle not found.")
    return bike


def update_bike(dealer: Dealer, bike_id: int, data: dict) -> Bike:
    """Update a vehicle's mutable fields (owner only)."""
    bike = get_bike(bike_id)
    if bike.dealer_id != dealer.id:
        raise ForbiddenError("You can only modify vehicles in your own inventory.")

    if bike.availability_status in ("RESERVED", "IN_TRANSIT"):
        raise ConflictError(f"Cannot edit vehicle while status is {bike.availability_status}.")

    if "model_id" in data and data["model_id"] != bike.model_id:
        model = db.session.get(BikeModel, data["model_id"])
        if model is None:
            raise NotFoundError("BikeModel not found.")
        bike.model_id = model.id

    next_chassis = data["chassis_number"].strip().upper() if data.get("chassis_number") else (None if "chassis_number" in data else bike.chassis_number)
    next_engine = data["engine_number"].strip().upper() if data.get("engine_number") else (None if "engine_number" in data else bike.engine_number)
    next_reg = data["registration_number"].strip().upper() if data.get("registration_number") else (None if "registration_number" in data else bike.registration_number)
    _check_unique_identifiers(
        next_chassis if "chassis_number" in data else None,
        next_engine if "engine_number" in data else None,
        next_reg if "registration_number" in data else None,
        exclude_bike_id=bike.id,
    )
    bike.chassis_number = next_chassis
    bike.engine_number = next_engine
    bike.registration_number = next_reg

    prev_status = bike.availability_status
    for field in ("bike_name", "variant", "colour", "manufacturing_year", "emission_standard", "contact_phone", "description"):
        if field in data:
            val = data[field]
            setattr(bike, field, val.strip() if isinstance(val, str) else val)

    if "listing_price" in data:
        bike.listing_price = Decimal(str(data["listing_price"]))

    if "availability_status" in data and data["availability_status"] != prev_status:
        new_status = data["availability_status"]
        if prev_status == "DRAFT" and new_status == "AVAILABLE":
            present_sides = {p.image_side for p in bike.photos}
            missing = sorted(REQUIRED_IMAGE_SIDES - present_sides)
            if missing:
                raise ValidationFailedError(
                    f"All four vehicle side photographs are required before publishing. Missing: {', '.join(missing)}"
                )
        bike.availability_status = new_status
        db.session.add(
            InventoryHistory(
                bike_id=bike.id,
                dealer_id=dealer.id,
                previous_status=prev_status,
                new_status=new_status,
            )
        )

    record_audit("BIKE_UPDATED", "Bike", bike.id, actor_id=dealer.id)
    db.session.commit()
    return bike


def archive_bike(dealer: Dealer, bike_id: int) -> Bike:
    """Archive/remove a vehicle listing (sets SOLD_OR_REMOVED)."""
    bike = get_bike(bike_id)
    if bike.dealer_id != dealer.id:
        raise ForbiddenError("You can only archive vehicles in your own inventory.")
    if bike.availability_status in ("RESERVED", "IN_TRANSIT"):
        raise ConflictError(f"Cannot archive vehicle while status is {bike.availability_status}.")

    prev_status = bike.availability_status
    bike.availability_status = "SOLD_OR_REMOVED"
    if prev_status != "SOLD_OR_REMOVED":
        db.session.add(
            InventoryHistory(
                bike_id=bike.id,
                dealer_id=dealer.id,
                previous_status=prev_status,
                new_status="SOLD_OR_REMOVED",
            )
        )
    record_audit("BIKE_ARCHIVED", "Bike", bike.id, actor_id=dealer.id)
    db.session.commit()
    return bike


def search_bikes(viewer: Dealer, params: dict, page: int, per_page: int):
    """Search and filter network inventory with pagination and sorting."""
    stmt = (
        select(Bike)
        .join(BikeModel, Bike.model_id == BikeModel.id)
        .join(Dealer, Bike.dealer_id == Dealer.id)
        .where(Dealer.account_status == "ACTIVE")
    )

    own_only = str(params.get("own_only", "")).lower() in ("true", "1", "yes")
    if own_only:
        stmt = stmt.where(Bike.dealer_id == viewer.id)
    else:
        stmt = stmt.where(Dealer.verification_status == "VERIFIED")
        if not params.get("dealer_id"):
            stmt = stmt.where(Bike.dealer_id != viewer.id)
        if status := params.get("availability_status"):
            stmt = stmt.where(Bike.availability_status == status.strip().upper())
        else:
            stmt = stmt.where(Bike.availability_status == "AVAILABLE")

    if own_only and (status := params.get("availability_status")):
        stmt = stmt.where(Bike.availability_status == status.strip().upper())

    if dealer_id := params.get("dealer_id"):
        stmt = stmt.where(Bike.dealer_id == int(dealer_id))
    if mfg := params.get("manufacturer"):
        stmt = stmt.where(BikeModel.manufacturer.ilike(f"%{mfg.strip()}%"))
    if model_name := params.get("model"):
        stmt = stmt.where(BikeModel.model_name.ilike(f"%{model_name.strip()}%"))
    if variant := params.get("variant"):
        stmt = stmt.where(Bike.variant.ilike(f"%{variant.strip()}%"))
    if colour := params.get("colour"):
        stmt = stmt.where(Bike.colour.ilike(f"%{colour.strip()}%"))
    if cc_min := params.get("engine_capacity_min"):
        stmt = stmt.where(BikeModel.engine_capacity >= int(cc_min))
    if cc_max := params.get("engine_capacity_max"):
        stmt = stmt.where(BikeModel.engine_capacity <= int(cc_max))
    if price_min := params.get("price_min"):
        stmt = stmt.where(Bike.listing_price >= Decimal(str(price_min)))
    if price_max := params.get("price_max"):
        stmt = stmt.where(Bike.listing_price <= Decimal(str(price_max)))
    if city := params.get("city"):
        stmt = stmt.where(Dealer.city.ilike(f"%{city.strip()}%"))
    if state := params.get("state"):
        stmt = stmt.where(Dealer.state.ilike(f"%{state.strip()}%"))
    if q := params.get("q"):
        like_q = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                BikeModel.manufacturer.ilike(like_q),
                BikeModel.model_name.ilike(like_q),
                Bike.variant.ilike(like_q),
                Bike.colour.ilike(like_q),
            )
        )

    sort = params.get("sort", "newest")
    if sort == "price_asc":
        stmt = stmt.order_by(Bike.listing_price.asc())
    elif sort == "price_desc":
        stmt = stmt.order_by(Bike.listing_price.desc())
    else:
        stmt = stmt.order_by(Bike.created_at.desc())

    return paginate_select(stmt, page, per_page)


def add_bike_photos(
    dealer: Dealer,
    bike_id: int,
    files: list,
    image_type: str = "PRIMARY",
    image_side: str = "FRONT",
) -> list[BikePhoto]:
    """Validate and upload/replace a side photograph for an owned vehicle."""
    bike = get_bike(bike_id)
    if bike.dealer_id != dealer.id:
        raise ForbiddenError("You can only upload photos to your own vehicles.")

    img_type = image_type.strip().upper()
    if img_type not in VALID_IMAGE_TYPES:
        raise ValidationFailedError(f"Invalid image_type '{img_type}'. Allowed: {sorted(VALID_IMAGE_TYPES)}")

    side = image_side.strip().upper()
    if side not in REQUIRED_IMAGE_SIDES:
        raise ValidationFailedError(f"Invalid image_side '{side}'. Allowed: {sorted(REQUIRED_IMAGE_SIDES)}")

    if not files:
        raise ValidationFailedError("At least one image file is required under field 'photos'.")

    created = []
    for f in files:
        url = upload_vehicle_image(f, bike.id, side=side)
        existing = db.session.scalar(
            select(BikePhoto).where(BikePhoto.bike_id == bike.id, BikePhoto.image_side == side)
        )
        if existing is not None:
            existing.image_url = url
            existing.image_type = img_type
            created.append(existing)
        else:
            photo = BikePhoto(bike_id=bike.id, image_url=url, image_side=side, image_type=img_type)
            db.session.add(photo)
            created.append(photo)

    record_audit(
        "BIKE_PHOTOS_UPLOADED",
        "Bike",
        bike.id,
        actor_id=dealer.id,
        metadata={"side": side, "count": len(created)},
    )
    db.session.commit()
    return created


def delete_bike_photo(dealer: Dealer, bike_id: int, image_side: str) -> None:
    """Remove an individual side photograph for an owned vehicle."""
    bike = get_bike(bike_id)
    if bike.dealer_id != dealer.id:
        raise ForbiddenError("You can only modify photos on your own vehicles.")
    side = image_side.strip().upper()
    if side not in REQUIRED_IMAGE_SIDES:
        raise ValidationFailedError(f"Invalid image_side '{side}'.")
    photo = db.session.scalar(select(BikePhoto).where(BikePhoto.bike_id == bike.id, BikePhoto.image_side == side))
    if photo is None:
        raise NotFoundError(f"No {side} photograph found for this vehicle.")
    db.session.delete(photo)
    record_audit("BIKE_PHOTO_DELETED", "Bike", bike.id, actor_id=dealer.id, metadata={"side": side})
    db.session.commit()


def publish_bike(dealer: Dealer, bike_id: int) -> Bike:
    """Publish a DRAFT vehicle after verifying all four side photographs exist."""
    bike = get_bike(bike_id)
    if bike.dealer_id != dealer.id:
        raise ForbiddenError("You can only publish your own vehicles.")
    if bike.availability_status not in ("DRAFT", "AVAILABLE"):
        raise ConflictError(f"Cannot publish vehicle from status {bike.availability_status}.")

    present_sides = {p.image_side for p in bike.photos}
    missing = sorted(REQUIRED_IMAGE_SIDES - present_sides)
    if missing:
        raise ValidationFailedError(
            f"All four vehicle side photographs are required before publishing. Missing: {', '.join(missing)}"
        )

    prev = bike.availability_status
    bike.availability_status = "AVAILABLE"
    if prev != "AVAILABLE":
        db.session.add(
            InventoryHistory(bike_id=bike.id, dealer_id=dealer.id, previous_status=prev, new_status="AVAILABLE")
        )
    record_audit("BIKE_PUBLISHED", "Bike", bike.id, actor_id=dealer.id)
    db.session.commit()
    return bike
