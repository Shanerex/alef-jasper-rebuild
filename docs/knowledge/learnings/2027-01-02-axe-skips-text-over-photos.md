tags: [accessibility, testing, photos]
axe cannot judge text contrast over an image, so a clean axe run says nothing about text on a hero photo.
`web/e2e/helpers/contrast.ts` swaps in a pure white photo and measures the pixels behind the text. Keep its self-test, which proves it fails when the shade is too thin.
