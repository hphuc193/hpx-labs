import os
import json
from typing import Dict, Any, Optional
import qrcode
from qrcode.constants import ERROR_CORRECT_L, ERROR_CORRECT_M, ERROR_CORRECT_Q, ERROR_CORRECT_H
import sqlparse
import yaml

def generate_qr_code(
    data: str,
    output_path: str,
    fg_color: str = "#000000",
    bg_color: str = "#FFFFFF",
    error_correction: str = "M",
    box_size: int = 10,
    border: int = 4
) -> Dict[str, Any]:
    ec_map = {
        "L": ERROR_CORRECT_L,
        "M": ERROR_CORRECT_M,
        "Q": ERROR_CORRECT_Q,
        "H": ERROR_CORRECT_H
    }
    ec_level = ec_map.get(error_correction.upper(), ERROR_CORRECT_M)
    
    qr = qrcode.QRCode(
        version=None,
        error_correction=ec_level,
        box_size=box_size,
        border=border
    )
    qr.add_data(data)
    qr.make(fit=True)
    
    img = qr.make_image(fill_color=fg_color, back_color=bg_color)
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    img.save(output_path)
    
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def format_sql(sql_text: str, keyword_case: str = "upper") -> str:
    formatted = sqlparse.format(
        sql_text,
        reindent=True,
        keyword_case=keyword_case,
        indent_width=2
    )
    return formatted

def yaml_to_json(yaml_str: str) -> str:
    data = yaml.safe_load(yaml_str)
    return json.dumps(data, indent=2, ensure_ascii=False)

def json_to_yaml(json_str: str) -> str:
    data = json.loads(json_str)
    return yaml.dump(data, allow_unicode=True, sort_keys=False)
