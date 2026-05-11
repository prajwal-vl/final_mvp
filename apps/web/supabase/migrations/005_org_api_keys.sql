-- Encryption/decryption helpers for BYOK storage
CREATE OR REPLACE FUNCTION encrypt_key(p_key text, p_secret text)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN pgp_sym_encrypt(p_key, p_secret);
END;
$$;

CREATE OR REPLACE FUNCTION decrypt_key(p_encrypted text, p_secret text)
RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  RETURN pgp_sym_decrypt(p_encrypted::bytea, p_secret);
END;
$$;
