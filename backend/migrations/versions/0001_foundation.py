"""Foundation migration marker.

The runtime currently creates the development schema from SQLAlchemy metadata;
this revision is the handoff point for Alembic-managed environments.
"""

revision = "0001_foundation"
down_revision = None
