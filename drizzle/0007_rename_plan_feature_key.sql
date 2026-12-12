UPDATE "plans"
SET "features" = ("features" - 'memberProfilePhoto') || jsonb_build_object('userProfilePhoto', "features"->'memberProfilePhoto')
WHERE "features" ? 'memberProfilePhoto';
