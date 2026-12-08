import { describe, expect, it } from "vitest";
import {
  combineExtractedIdentification,
  extractFromFileName,
  identificationScanPurpose,
  mergeExtractedIdentification,
  parseIdentificationText,
  parsePassportMrz,
} from "./identification-scan";

describe("identification scan extraction", () => {
  it("fills national ID number and names from a front-scan filename", () => {
    const extracted = extractFromFileName(
      "Abebe_Kebede_NID_004567890123.jpg",
      "Passport"
    );
    expect(extracted.identificationType).toBe("National ID");
    expect(extracted.identificationNumber).toBe("004567890123");
    expect(extracted.firstName).toBe("Abebe");
    expect(extracted.lastName).toBe("Kebede");
    expect(extracted.source).toBe("filename");
  });

  it("reads passport number and date of birth from a filename", () => {
    const extracted = extractFromFileName(
      "passport_EP0293847_1990-05-12_front.jpg",
      "National ID"
    );
    expect(extracted.identificationType).toBe("Passport");
    expect(extracted.identificationNumber).toBe("EP0293847");
    expect(extracted.dateOfBirth).toBe("1990-05-12");
  });

  it("reads a driver license token from a filename", () => {
    const extracted = extractFromFileName("scan_DL-AA99331.png", "Other");
    expect(extracted.identificationType).toBe("Driver License");
    expect(extracted.identificationNumber).toBe("AA99331");
  });

  it("parses passport MRZ into name, number, date of birth, and gender", () => {
    const extracted = parsePassportMrz(
      "P<ETHKEBEDE<<ABEBE<MEKONNEN<<<<<<<<<<<<<<<<<<\nEP02938475ETH9005121M3001015<<<<<<<<<<<<<<06"
    );
    expect(extracted).toMatchObject({
      identificationType: "Passport",
      identificationNumber: "EP0293847",
      firstName: "Abebe",
      middleName: "Mekonnen",
      lastName: "Kebede",
      dateOfBirth: "1990-05-12",
      gender: "Male",
      source: "mrz",
    });
  });

  it("parses labeled identification text from a QR or OCR payload", () => {
    const extracted = parseIdentificationText(
      [
        "National ID",
        "Name: Hana Tesfaye Bekele",
        "FAN: 1234567890123456",
        "DOB: 08/03/1988",
        "Sex: F",
      ].join("\n"),
      "Other"
    );
    expect(extracted.identificationType).toBe("National ID");
    expect(extracted.identificationNumber).toBe("1234567890123456");
    expect(extracted.firstName).toBe("Hana");
    expect(extracted.middleName).toBe("Tesfaye");
    expect(extracted.lastName).toBe("Bekele");
    expect(extracted.dateOfBirth).toBe("1988-03-08");
    expect(extracted.gender).toBe("Female");
  });

  it("prefers barcode or MRZ text over the filename when combining a scan", () => {
    const extracted = combineExtractedIdentification(
      "scan.jpg",
      "National ID",
      "Passport No: EP8899001\nFirst name: Lulit\nLast name: Hailu"
    );
    expect(extracted.identificationType).toBe("Passport");
    expect(extracted.identificationNumber).toBe("EP8899001");
    expect(extracted.firstName).toBe("Lulit");
    expect(extracted.lastName).toBe("Hailu");
  });

  it("merges extracted fields into the register form", () => {
    const { values, filled } = mergeExtractedIdentification(
      {
        firstName: "",
        middleName: "",
        lastName: "",
        dateOfBirth: "",
        gender: "",
        identificationType: "Other",
        identificationNumber: "",
      },
      extractFromFileName("Maya_Stone_NID_8899001122.jpg", "National ID")
    );
    expect(values).toMatchObject({
      firstName: "Maya",
      lastName: "Stone",
      identificationType: "National ID",
      identificationNumber: "8899001122",
    });
    expect(filled).toEqual(
      expect.arrayContaining([
        "firstName",
        "lastName",
        "identificationType",
        "identificationNumber",
      ])
    );
  });

  it("labels a stored document as a front scan", () => {
    expect(identificationScanPurpose("Passport")).toBe("Passport (front scan)");
  });
});
