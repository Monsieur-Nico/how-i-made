// piexifjs ships without types; the fixtures only use these parts of it.
declare module "piexifjs" {
  const piexif: {
    ImageIFD: Record<"Make" | "Model" | "Software" | "Orientation", number>;
    ExifIFD: Record<"DateTimeOriginal" | "ExposureTime" | "FNumber" | "ISOSpeedRatings" | "FocalLength" | "LensModel", number>;
    GPSIFD: Record<
      | "GPSVersionID" | "GPSLatitudeRef" | "GPSLatitude" | "GPSLongitudeRef" | "GPSLongitude"
      | "GPSAltitudeRef" | "GPSAltitude" | "GPSHPositioningError",
      number
    >;
    dump(exif: Record<string, Record<number, unknown>>): string;
    insert(exif: string, jpeg: string): string;
  };
  export default piexif;
}
