export type OrganizationRole = "owner" | "admin" | "recruiter" | "viewer";

export const ORGANIZATION_PERMISSIONS = {
  viewOrganization: ["owner", "admin", "recruiter", "viewer"],
  viewApplications: ["owner", "admin", "recruiter", "viewer"],
  manageApplications: ["owner", "admin", "recruiter"],
  createJobs: ["owner", "admin", "recruiter"],
  editOrganization: ["owner", "admin"],
  submitVerification: ["owner", "admin"],
  inviteMembers: ["owner"],
  removeMembers: ["owner"],
  transferOwnership: ["owner"],
} as const satisfies Record<string, readonly OrganizationRole[]>;

export type OrganizationPermission = keyof typeof ORGANIZATION_PERMISSIONS;

export function hasOrganizationPermission(role: OrganizationRole, permission: OrganizationPermission) {
  return (ORGANIZATION_PERMISSIONS[permission] as readonly OrganizationRole[]).includes(role);
}

export function canReadPrivateSeekerAsset(input: {
  requesterRole: "seeker" | "recruiter" | "admin";
  isOwner: boolean;
  hasSubmittedApplication: boolean;
  profileOpenToVerifiedRecruiter?: boolean;
}) {
  if (input.requesterRole === "admin" || input.isOwner) return true;
  return (
    input.requesterRole === "recruiter" &&
    (input.hasSubmittedApplication || Boolean(input.profileOpenToVerifiedRecruiter))
  );
}
