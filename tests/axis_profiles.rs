//! Test only synthetic records in disposable profile folders. No OS credentials or user files.
use axis::config::Paths;
use axis::storage::{ClearSelection, DownloadState, Store};
use axis::vault::{ContactProfile, PasswordEntry, Vault};
use rusqlite::Connection;

fn records(paths: &Paths, key: u8) -> (Store, Vault) {
    let store = Store::open(&paths.storage_file()).unwrap();
    let vault = Vault::open_with_key(&paths.data_dir.join("test-vault.sqlite"), [key; 32]).unwrap();
    (store, vault)
}

const LOGIN: &str = "https://school.example/";

fn populate(paths: &Paths, key: u8, owner: &str) {
    let (db, vault) = records(paths, key);
    let url = format!("https://school.example/{owner}");
    db.record_visit(&url, owner, 1).unwrap();
    db.add_bookmark(&url, owner, 1).unwrap();
    let download = db.add_download(&url, owner, owner, 1).unwrap();
    db.finish_download(download, DownloadState::Completed, None, 10, 2).unwrap();
    db.put_favicon("https://school.example", "image/png", owner.as_bytes(), 10).unwrap();
    vault.save_contact(&ContactProfile { full_name: owner.to_owned(), ..Default::default() }).unwrap();
    vault
        .save_password(&PasswordEntry {
            origin: LOGIN.into(),
            username: owner.into(),
            password: "test-only".into(),
            ..Default::default()
        })
        .unwrap();
}

fn verify(paths: &Paths, key: u8, owner: &str, other: &str) {
    let (db, vault) = records(paths, key);
    assert_eq!(db.history_count().unwrap(), 1);
    assert_eq!(db.history("", 10, 0).unwrap()[0].title, owner);
    assert!(db.suggest(other, 20).unwrap().is_empty());
    assert!(!db.suggest(owner, 20).unwrap().is_empty());
    let downloads = db.downloads(10).unwrap();
    assert_eq!(downloads.len(), 1);
    assert_eq!(downloads[0].file_name, owner);
    assert_eq!(db.bookmarks("").unwrap()[0].title, owner);
    let icon = db.favicon_key("https://school.example").unwrap().unwrap();
    assert_eq!(db.favicon_by_key(&icon).unwrap().unwrap().1, owner.as_bytes());
    let logins = vault.passwords_for_origin(LOGIN).unwrap();
    assert_eq!(logins.len(), 1);
    assert_eq!(logins[0].username, owner);
    assert_eq!(vault.list_contacts().unwrap()[0].full_name, owner);
}

#[test]
fn profile_records_remain_separate_after_reopen_and_clear() {
    let temp = tempfile::tempdir().unwrap();
    let main = Paths::under(temp.path());
    let study = Paths::under(&main.data_dir.join("profiles/space-4"));
    populate(&main, 1, "Personal");
    populate(&study, 2, "University");
    verify(&main, 1, "Personal", "University");
    verify(&study, 2, "University", "Personal");
    {
        let (db, vault) = records(&study, 2);
        db.clear(ClearSelection {
            history: true,
            downloads: true,
            bookmarks: true,
            favicons: true,
            ..Default::default()
        })
        .unwrap();
        vault.wipe_all().unwrap();
    }
    let (db, vault) = records(&study, 2);
    assert_eq!(db.history_count().unwrap(), 0);
    assert!(db.downloads(5).unwrap().is_empty());
    assert!(db.bookmarks("").unwrap().is_empty());
    assert!(db.favicon_key("https://school.example").unwrap().is_none());
    assert!(vault.list_passwords().unwrap().is_empty());
    assert!(vault.list_contacts().unwrap().is_empty());
    verify(&main, 1, "Personal", "University");
}

#[test]
fn migration_can_be_retried_after_an_interrupted_schema_change() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.sqlite");
    let before = dir.path().join("library.sqlite.before-spaces");
    {
        let db = Connection::open(&path).unwrap();
        db.execute_batch(
            "PRAGMA user_version=5;
          CREATE TABLE bookmark_folders (id INTEGER PRIMARY KEY, name TEXT, parent_id INTEGER);
          CREATE TABLE import_batches (id TEXT PRIMARY KEY);
          CREATE TABLE bookmarks (id INTEGER PRIMARY KEY, url TEXT UNIQUE, title TEXT, added_at INTEGER,
            position INTEGER, folder_id INTEGER, import_batch_id TEXT);
          INSERT INTO bookmarks VALUES (7, 'https://school.example/', 'Saved course', 1, 0, NULL, NULL);
          CREATE TABLE scoped_bookmarks (id INTEGER PRIMARY KEY);",
        )
        .unwrap();
    }
    // The conflicting table forces a failure after migration has begun.
    assert!(Store::open(&path).is_err());
    assert!(before.is_file());
    for file in [&path, &before] {
        let db = Connection::open(file).unwrap();
        assert_eq!(db.pragma_query_value(None, "user_version", |r| r.get::<_, i64>(0)).unwrap(), 5);
        assert_eq!(
            db.query_row("SELECT title FROM bookmarks WHERE id=7", [], |r| r.get::<_, String>(0)).unwrap(),
            "Saved course"
        );
        assert_eq!(
            db.query_row("SELECT count(*) FROM pragma_table_info('bookmark_folders') WHERE name='space_id'", [], |r| r
                .get::<_, i64>(0))
                .unwrap(),
            0
        );
    }
    let original = std::fs::read(&before).unwrap();
    Connection::open(&path).unwrap().execute_batch("DROP TABLE scoped_bookmarks;").unwrap();
    let store = Store::open(&path).unwrap();
    assert_eq!(store.bookmark_id_by_url(LOGIN), Some(7));
    assert_eq!(std::fs::read(&before).unwrap(), original);
}
