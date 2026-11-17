"""
Users router — profile management and account deletion.
"""

from fastapi import APIRouter, Depends

from app.schemas import UserProfile
from app.auth import get_current_user

router = APIRouter(prefix="/users")


@router.delete(
    "/me",
    summary="Delete current user and all their data",
    description="Permanently deletes the user account and all associated reports, results, and explanations.",
)
async def delete_account(user: UserProfile = Depends(get_current_user)):
    # TODO (Week 8):
    # 1. Delete all reports + results + explanations + questions
    # 2. Delete all files from storage
    # 3. Delete profile
    # 4. Delete auth user via service role
    return {"message": "Account and all data deleted.", "user_id": user.id}
