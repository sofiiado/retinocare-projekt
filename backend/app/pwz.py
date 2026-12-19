def is_valid_pwz(number: str) -> bool:
    if len(number) != 7 or not number.isdigit():
        return False
    digits = [int(ch) for ch in number]
    check = sum(weight * digit for weight, digit in enumerate(digits[1:], start=1)) % 11
    return check not in (0, 10) and check == digits[0]
