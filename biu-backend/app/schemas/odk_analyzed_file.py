from datetime import datetime
from pydantic import BaseModel


class OdkAnalyzedFileResponse(BaseModel):
    id: int
    original_filename: str
    content_type: str
    file_size: int
    reporting_period: str
    notes: str
    uploaded_by: str
    uploaded_at: datetime

    model_config = {"from_attributes": True}
