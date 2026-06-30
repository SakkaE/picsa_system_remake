import os
import sys
import bcrypt
import psycopg2
from psycopg2.extras import RealDictCursor
import dotenv

dotenv.load_dotenv()

def main():
    conn = psycopg2.connect(
        host=os.getenv('PGHOST', 'localhost'),
        port=os.getenv('PGPORT', '5432'),
        dbname=os.getenv('PGDATABASE', 'picsa'),
        user=os.getenv('PGUSER', 'postgres'),
        password=os.getenv('PGPASSWORD', '')
    )
    cur = conn.cursor(cursor_factory=RealDictCursor)

    users = {
        'admin@picsa.org': 'admin123',
        'chikondi@picsa.org': 'officer123',
        'john@picsa.org': 'farmer123',
        'mary@picsa.org': 'farmer123'
    }

    for email, plain in users.items():
        hashed = bcrypt.hashpw(plain.encode('utf-8'), bcrypt.gensalt(12)).decode('utf-8')
        cur.execute("UPDATE users SET password_hash = %s WHERE email = %s", (hashed, email))
        if cur.rowcount:
            print(f"Updated password for {email}")
        else:
            print(f"User {email} not found")

    conn.commit()
    cur.close()
    conn.close()
    print("Password seeding complete.")

if __name__ == '__main__':
    main()