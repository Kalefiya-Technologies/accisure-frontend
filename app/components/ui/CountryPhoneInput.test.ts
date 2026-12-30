import { describe, expect, it } from "vitest";
import { ethiopianNationalDigits } from "./CountryPhoneInput";

describe("ethiopianNationalDigits", () => {
  it("keeps a 9-digit local mobile number", () => {
    expect(ethiopianNationalDigits("911555010")).toBe("911555010");
    expect(ethiopianNationalDigits("+251911555010")).toBe("911555010");
  });

  it("cuts a typed 251 prefix from the national field", () => {
    expect(ethiopianNationalDigits("251905835")).toBe("905835");
    expect(ethiopianNationalDigits("+251251905835")).toBe("905835");
    expect(ethiopianNationalDigits("251911555010")).toBe("911555010");
  });

  it("strips a leading trunk zero", () => {
    expect(ethiopianNationalDigits("0911555010")).toBe("911555010");
  });

  it("returns empty for blank input", () => {
    expect(ethiopianNationalDigits("")).toBe("");
    expect(ethiopianNationalDigits("251")).toBe("");
    expect(ethiopianNationalDigits("+251")).toBe("");
  });
});
