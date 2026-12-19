## Tab bar reorder handles stay attached to a native view

- Surfaces: mobile
- Change: Settings > Tab Bar reorder handles, and the other mobile GestureDetector children that could flatten, now keep a native view so pan gestures attach. Opening Tab Bar no longer logs the GestureDetector view-flattening error, and handle drag can reorder tabs.
- Who notices: Anyone who opens Settings > Tab Bar on the phone, and anyone who uses the other mobile drag or dismiss gestures that share this detector contract.
- Operator steps: none
