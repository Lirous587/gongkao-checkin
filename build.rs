fn main(){
    cc::Build::new().cpp(true).file("src/address.cpp").file("src/backup.cpp").file("src/alert.cpp").flag("/utf-8").compile("address");
    println!("cargo:rerun-if-changed=src/address.cpp");
    println!("cargo:rustc-link-lib=ole32");
    println!("cargo:rustc-link-lib=oleaut32");
    println!("cargo:rerun-if-changed=src/backup.cpp");
    println!("cargo:rustc-link-lib=comdlg32");
    println!("cargo:rerun-if-changed=src/alert.cpp");
    println!("cargo:rustc-link-lib=gdiplus");
    println!("cargo:rustc-link-lib=shlwapi");
    tauri_build::build()
}

