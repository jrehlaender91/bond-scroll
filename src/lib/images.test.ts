import { describe, expect, it } from "vitest";
import { compressImage, makeThumbnail, thumbPathOf } from "./images";

describe("thumbPathOf", () => {
  it("puts the small copy beside the photo", () => {
    expect(thumbPathOf("couple/moment/photo.png")).toBe("couple/moment/thumb_photo.jpg");
  });

  it("only changes the last extension", () => {
    expect(thumbPathOf("couple/moment/my.trip.heic")).toBe("couple/moment/thumb_my.trip.jpg");
  });

  it("works without a folder", () => {
    expect(thumbPathOf("photo.jpg")).toBe("thumb_photo.jpg");
  });
});

describe("photos that can't be resized", () => {
  it("uploads a GIF untouched, so it keeps its animation", async () => {
    const gif = new File(["gif"], "dance.gif", { type: "image/gif" });
    expect(await compressImage(gif)).toBe(gif);
    expect(await makeThumbnail(gif)).toBeNull();
  });
});
