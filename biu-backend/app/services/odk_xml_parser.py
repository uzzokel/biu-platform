import hashlib
import uuid
import xml.etree.ElementTree as ET
from typing import Any


def compute_md5(content: str) -> str:
    return hashlib.md5(content.encode("utf-8")).hexdigest()


def extract_form_metadata(xml_content: str) -> tuple[str | None, str | None]:
    root = ET.fromstring(xml_content)
    for elem in root.iter():
        tag_local = elem.tag.split("}")[-1]
        if tag_local == "instance" and elem.attrib.get("id"):
            return elem.attrib.get("id"), elem.attrib.get("version")
    return root.attrib.get("id"), root.attrib.get("version")


def _flatten_element(elem: ET.Element, prefix: str, out: dict[str, Any]) -> None:
    tag = elem.tag.split("}")[-1]
    if tag in {"meta", "instanceID", "deprecatedID"}:
        return

    children = list(elem)
    key = f"{prefix}.{tag}" if prefix else tag

    if not children:
        text = (elem.text or "").strip()
        out[key] = text
        return

    for child in children:
        _flatten_element(child, key, out)


def parse_submission_xml(xml_bytes: bytes) -> tuple[str, str, dict[str, Any]]:
    root = ET.fromstring(xml_bytes)
    form_id = root.attrib.get("id") or "unknown_form"
    form_version = root.attrib.get("version") or "1"

    instance_id: str | None = None
    for elem in root.iter():
        if elem.tag.split("}")[-1] == "instanceID" and (elem.text or "").strip():
            instance_id = (elem.text or "").strip()
            break

    if not instance_id:
        instance_id = f"uuid:{uuid.uuid4()}"

    answers: dict[str, Any] = {}
    for child in list(root):
        if child.tag.split("}")[-1] == "meta":
            continue
        _flatten_element(child, "", answers)

    return form_id, form_version, instance_id, answers  # type: ignore[return-value]