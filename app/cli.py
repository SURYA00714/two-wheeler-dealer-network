"""Flask CLI commands and idempotent initial seed helper."""

import click
from flask.cli import with_appcontext
from sqlalchemy import select
from werkzeug.security import generate_password_hash
from app.extensions import db
from app.models.bike_model import BikeModel
from app.models.dealer import Dealer


def seed_initial_data() -> None:
    """Idempotently seed Super Admin, sample dealers, and two-wheeler models."""
    if not db.session.scalar(select(Dealer).where(Dealer.dealer_id == "ADM-000001")):
        db.session.add(
            Dealer(
                dealer_id="ADM-000001",
                dealership_name="MotoGrid Network HQ",
                owner_name="System Administrator",
                email="admin@motogrid.local",
                phone="9000000000",
                password_hash=generate_password_hash("AdminPass123!"),
                address="100 Residency Road",
                city="Bengaluru",
                state="Karnataka",
                postal_code="560025",
                role="SUPER_ADMIN",
                verification_status="VERIFIED",
                account_status="ACTIVE",
            )
        )

    sample_dealers = [
        {
            "dealer_id": "DLR-ALPHA1",
            "dealership_name": "Alpha MotoHub",
            "owner_name": "Arjun Mehta",
            "email": "alpha@motogrid.local",
            "phone": "9840011223",
            "address": "42 Mount Road",
            "city": "Chennai",
            "state": "Tamil Nadu",
            "postal_code": "600002",
        },
        {
            "dealer_id": "DLR-BETA02",
            "dealership_name": "Apex Two-Wheelers",
            "owner_name": "Vikram Rao",
            "email": "beta@motogrid.local",
            "phone": "9845099887",
            "address": "18 Indiranagar 100ft Rd",
            "city": "Bengaluru",
            "state": "Karnataka",
            "postal_code": "560038",
        },
    ]
    for d in sample_dealers:
        if not db.session.scalar(select(Dealer).where(Dealer.dealer_id == d["dealer_id"])):
            db.session.add(
                Dealer(
                    **d,
                    password_hash=generate_password_hash("DealerPass123!"),
                    role="VERIFIED_DEALER",
                    verification_status="VERIFIED",
                    account_status="ACTIVE",
                )
            )

    if not db.session.scalar(select(Dealer).where(Dealer.dealer_id == "DLR-PEND03")):
        db.session.add(
            Dealer(
                dealer_id="DLR-PEND03",
                dealership_name="Pending City Bikes",
                owner_name="Kiran Kumar",
                email="pending@motogrid.local",
                phone="9840055667",
                password_hash=generate_password_hash("DealerPass123!"),
                address="88 Anna Nagar",
                city="Madurai",
                state="Tamil Nadu",
                postal_code="625020",
                role="PENDING_DEALER",
                verification_status="PENDING",
                account_status="ACTIVE",
            )
        )

    models = [
        ("Royal Enfield", "Classic 350", "MOTORCYCLE", 349),
        ("Royal Enfield", "Himalayan 450", "MOTORCYCLE", 452),
        ("Honda", "Activa 6G", "SCOOTER", 109),
        ("Yamaha", "YZF-R15 V4", "MOTORCYCLE", 155),
        ("TVS", "Apache RTR 160 4V", "MOTORCYCLE", 160),
        ("Ather", "450X Gen 3", "ELECTRIC_TWO_WHEELER", 0),
    ]
    for mfg, name, cat, cc in models:
        exists = db.session.scalar(
            select(BikeModel).where(
                BikeModel.manufacturer == mfg,
                BikeModel.model_name == name,
                BikeModel.engine_capacity == cc,
            )
        )
        if not exists:
            db.session.add(BikeModel(manufacturer=mfg, model_name=name, category=cat, engine_capacity=cc))

    db.session.commit()


@click.command("seed")
@with_appcontext
def seed_command():
    """Seed initial Super Admin, sample verified/pending dealers, and two-wheeler models."""
    seed_initial_data()
    click.echo("Seeded ADM-000001, DLR-ALPHA1, DLR-BETA02, DLR-PEND03, and 6 bike models.")
