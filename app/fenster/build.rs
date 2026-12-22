use std::{fs, io, path::Path};

/// Copies the interface, which then becomes part of the program.
fn copy(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for e in fs::read_dir(from)? {
        let e = e?;
        let target = to.join(e.file_name());
        if e.file_type()?.is_dir() { copy(&e.path(), &target)? } else { fs::copy(e.path(), target)?; }
    }
    Ok(())
}
fn main() {
    println!("cargo:rerun-if-changed=../../public");
    let ui = Path::new("../target/oberflaeche");
    let _ = fs::remove_dir_all(ui);
    copy(Path::new("../../public"), ui).expect("copy the interface");
    tauri_build::build()
}
