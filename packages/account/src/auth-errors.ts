const ERROR_MESSAGES: Record<
  string,
  { title: string; description: string } | undefined
> = {
  account_not_linked: {
    title: "Account Already Exists",
    description:
      "This email is already registered with a different sign-in method. Please sign in using the method you originally used.",
  },
  unable_to_create_user: {
    title: "Account Creation Failed",
    description:
      "We were unable to create your account. Please try again or use a different sign-in method.",
  },
  state_not_found: {
    title: "Session Expired",
    description:
      "Your authentication session has expired. This usually happens if you took too long to complete the sign-in. Please try again.",
  },
  no_code: {
    title: "Authentication Incomplete",
    description:
      "The sign-in provider did not return the required authorization. Please try again.",
  },
  invalid_code: {
    title: "Invalid Authorization",
    description:
      "The authorization code was invalid or has expired. Please try signing in again.",
  },
  unable_to_get_user_info: {
    title: "Profile Unavailable",
    description:
      "We could not retrieve your profile information from the sign-in provider. Please try again or use a different method.",
  },
  access_denied: {
    title: "Access Denied",
    description:
      "You denied permission to access your account. To sign in, you need to grant the required permissions.",
  },
}

const DEFAULT_ERROR = {
  title: "Authentication Error",
  description: "Something went wrong during sign-in. Please try again.",
}

export function getAuthErrorInfo(error: string) {
  return ERROR_MESSAGES[error] ?? DEFAULT_ERROR
}
