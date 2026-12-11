def XOR_single(ciphertext_hex):
    # Konversi string hex ke bytes
    try:
        ciphertext = bytes.fromhex(ciphertext_hex)
    except ValueError:
        print("Error: Format hex tidak valid!")
        return

    print(f"[*] Menjelajahi 256 kemungkinan kunci...\n")
    print(f"{'Kunci (Hex)':<12} | {'Kunci (Char)':<12} | {'Hasil Dekripsi'}")
    print("-" * 65)

    # Uji coba seluruh kemungkinan kunci 1 byte (0 - 255)
    for key in range(256):
        # Operasi XOR tiap byte ciphertext dengan kunci saat ini
        decrypted_bytes = bytes([b ^ key for b in ciphertext])
        
        # Filter hanya tampilkan jika hasilnya berupa karakter ASCII printable
        # (biasanya huruf, angka, spasi, dan tanda baca standar)
        if all(32 <= b <= 126 or b in (9, 10, 13) for b in decrypted_bytes):
            try:
                decrypted_text = decrypted_bytes.decode('utf-8')
                key_char = chr(key) if 32 <= key <= 126 else '?'
                print(f"0x{key:02X} ({key}):{'':<4} | '{key_char}':<10 | {decrypted_text}")
            except UnicodeDecodeError:
                continue

# Contoh Penggunaan:
# Masukkan ciphertext dalam bentuk hex string di sini
ciphertext_example = "081f1e161317130e21226a28052d6b2e32056a34690538232e69056b6f052d696e3127"

XOR_single(ciphertext_example)