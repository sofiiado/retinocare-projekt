from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str
    secret_key: str
    access_token_expire_minutes: int = 60
    upload_dir: str = "uploads"
    max_photo_mb: int = 10
    max_attachment_mb: int = 10
    timezone: str = "Europe/Warsaw"

    app_url: str = "http://localhost"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_security: str = "starttls"
    mail_from: str = ""
    require_email_verification: bool = True
    reminder_hour: int = 8
    google_client_id: str = ""
    require_2fa_for_staff: bool = False

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()