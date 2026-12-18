import json
from pathlib import Path
from fnmatch import fnmatchcase


BASE_DIR = Path(__file__).resolve().parents[2]
POLICY_DIR = BASE_DIR / "iam"


def load_policy(filename: str):
    policy_path = POLICY_DIR / filename

    with open(policy_path, "r", encoding="utf-8") as file:
        return json.load(file)


def check_permission(
    policy_filename: str,
    action: str,
    resource: str = "*"
) -> bool:

    policy = load_policy(policy_filename)

    allowed = False

    for statement in policy.get("Statement", []):

        actions = statement.get("Action", [])
        resources = statement.get("Resource", "*")
        effect = statement.get("Effect", "Deny")

        if isinstance(actions, str):
            actions = [actions]

        if isinstance(resources, str):
            resources = [resources]

        action_matches = any(
            fnmatchcase(action.lower(), item.lower())
            for item in actions
        )

        resource_matches = any(
            fnmatchcase(resource, item)
            for item in resources
        )

        if action_matches and resource_matches:

            if effect == "Deny":
                return False

            if effect == "Allow":
                allowed = True

    return allowed


if __name__ == "__main__":

    bucket_arn = "arn:aws:s3:::cloudpilot-documents"
    object_arn = "arn:aws:s3:::cloudpilot-documents/test.pdf"

    tests = [
        ("s3_policy.json", "s3:PutObject", object_arn),
        ("s3_policy.json", "s3:GetObject", object_arn),
        ("s3_policy.json", "s3:DeleteObject", object_arn),
        ("admin_s3_policy.json", "s3:DeleteObject", object_arn),
        ("admin_s3_policy.json", "s3:ListBucket", bucket_arn),
    ]

    for policy_name, action, resource in tests:

        result = check_permission(
            policy_name,
            action,
            resource
        )

        print(
            f"{policy_name} | {action} | "
            f"{'ALLOWED' if result else 'DENIED'}"
        )
