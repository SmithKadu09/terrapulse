import threading

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from app.assistant import check_key

router = APIRouter()

# Prevent concurrent PDF generation.
_report_lock = threading.Lock()


class ReportIn(BaseModel):
    district: str
    from_year: int = Field(ge=2000, le=2023)
    to_year: int = Field(ge=2000, le=2023)


@router.post(
    "/ml/report/district",
    dependencies=[Depends(check_key)]
)
def district_report(body: ReportIn):
    from app import main as m

    if body.to_year < body.from_year:
        raise HTTPException(
            status_code=400,
            detail="to_year must not be before from_year"
        )

    names = {
        name.lower(): name
        for name in m.store["district"].unique()
    }

    district = names.get(body.district.strip().lower())

    if not district:
        raise HTTPException(
            status_code=404,
            detail="Unknown district"
        )

    # Load heavy PDF dependencies only when required.
    with _report_lock:
        from app.report_impl import build_pdf

        pdf = build_pdf(
            m,
            district,
            body.from_year,
            body.to_year
        )

    return Response(
        content=pdf,
        media_type="application/pdf"
    )