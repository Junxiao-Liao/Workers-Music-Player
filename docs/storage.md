# Storage

Workers Music Player stops at **9 GB** by default, just under Cloudflare R2's 10 GB free allowance. That is about 2,300 four-minute songs at 128 kbps. An upload that would not fit is refused before it is sent.

Admins see the details in **Admin**, then **Storage**.

## Space

The space each library uses, and the ten largest songs. A file shared by two libraries is stored once but counted in both, so the libraries can add up to more than the total.

## Trash

A deleted song stays in the trash for 30 days and still takes up space. **Undo** brings it back at once. After that, an admin can restore it, with its places in playlists, or choose **Delete now** to free the space.

Songs from a deleted library can only be deleted, not restored.

## Activity

Uploads, deletions, restores and failures from the last 30 days, with who, when and how big.

## Daily cleanup

Between 03:00 and 04:00 UTC, a small job:

- removes songs that have been in the trash for 30 days
- removes uploads that were never finished
- compares the recorded usage with the real bucket

Usage can read a little high until then: a song that another library already holds is counted again at first, so nobody can find out what other libraries contain by watching the free space.

Files it finds in the bucket but does not recognise count towards usage and are never deleted.

## Change the limit

Add this to `backend/wrangler.toml` and [deploy again](./self-hosting#update). The value is in bytes; above 10 GB, R2 may charge you.

```toml
[vars]
STORAGE_LIMIT_BYTES = "20000000000"
```
