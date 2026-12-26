"""Persistent queue for the single-process local Cortex API."""
import calendar
import hashlib
import json
import sqlite3
import time
from contextlib import contextmanager

from fastapi import HTTPException

DAY = 86400


def month_bounds(now):
    year, month = time.gmtime(now)[:2]
    start = calendar.timegm((year, month, 1, 0, 0, 0))
    return start, start + calendar.monthrange(year, month)[1] * DAY


class Jobs:
    def __init__(self, path, account_limit=10, global_limit=100, monthly_limit=100):
        self.path = path
        self.account_limit = account_limit
        self.global_limit = global_limit
        self.monthly_limit = monthly_limit
        with self.transaction() as db:
            db.execute("CREATE TABLE IF NOT EXISTS calls (day INTEGER PRIMARY KEY, total INTEGER)")
            db.execute("""CREATE TABLE IF NOT EXISTS jobs (
                owner TEXT, id TEXT, created REAL, digest TEXT, state TEXT,
                source TEXT, draft TEXT, result TEXT, attempts INTEGER DEFAULT 0,
                PRIMARY KEY(owner,id))""")

            # Keep counts independent of the seven-day job retention period.
            db.execute("""CREATE TABLE IF NOT EXISTS monthly_jobs (
                owner TEXT PRIMARY KEY, reset INTEGER NOT NULL, total INTEGER NOT NULL)""")
            now = int(time.time())
            start, reset = month_bounds(now)
            db.execute("""INSERT OR IGNORE INTO monthly_jobs
                          SELECT owner, ?, count(*) FROM jobs WHERE created>=? GROUP BY owner""",
                       (reset, start))

    @contextmanager
    def transaction(self):
        db = sqlite3.connect(self.path)
        db.execute("PRAGMA secure_delete=ON")
        db.row_factory = sqlite3.Row
        try:
            with db:
                db.execute("BEGIN IMMEDIATE")
                yield db
        finally:
            db.close()

    def usage(self, owner):
        with self.transaction() as db:
            return self.allowance(db, owner)

    def capacity(self, db):
        start = int(time.time() // DAY) * DAY
        calls = db.execute("SELECT total FROM calls WHERE day=?", (start,)).fetchone()
        return start, (calls[0] if calls else 0) >= self.global_limit

    def allowance(self, db, owner):
        start, blocked = self.capacity(db)
        used = db.execute("SELECT count(*) FROM jobs WHERE owner=? AND created>=?",
                          (owner, start)).fetchone()[0]
        _, reset = month_bounds(start)
        count = db.execute("SELECT total FROM monthly_jobs WHERE owner=? AND reset=?",
                           (owner, reset)).fetchone()
        return dict(used=used, limit=self.account_limit, reset=start + DAY, blocked=blocked,
                    monthly_used=count[0] if count else 0, monthly_limit=self.monthly_limit,
                    monthly_reset=reset)

    def reserve_call(self):
        with self.transaction() as db:
            start, blocked = self.capacity(db)
            if blocked:
                raise HTTPException(429)
            db.execute("""INSERT INTO calls VALUES (?,1)
                          ON CONFLICT(day) DO UPDATE SET total=total+1""", (start,))

    def submit(self, owner, key, source):
        digest = hashlib.sha256(source.encode()).hexdigest()
        with self.transaction() as db:
            existing = db.execute("SELECT digest FROM jobs WHERE owner=? AND id=?", (owner, key)).fetchone()
            if existing:
                if existing[0] != digest:
                    raise HTTPException(409)
                return
            usage = self.allowance(db, owner)
            if (usage["blocked"] or usage["used"] >= self.account_limit
                    or usage["monthly_used"] >= self.monthly_limit):
                raise HTTPException(429)
            db.execute("INSERT OR REPLACE INTO monthly_jobs VALUES (?,?,?)",
                       (owner, usage["monthly_reset"], usage["monthly_used"] + 1))
            db.execute("""INSERT INTO jobs(owner,id,created,digest,state,source)
                          VALUES(?,?,?,?,'preparing',?)""", (owner, key, time.time(), digest, source))

    def cancel(self, owner, key):
        with self.transaction() as db:
            db.execute("""UPDATE jobs SET state='cancelled',source=NULL,draft=NULL
                          WHERE owner=? AND id=? AND source IS NOT NULL""", (owner, key))

    def expire(self, db):
        now = time.time()
        db.execute("""UPDATE jobs SET state='expired',source=NULL,draft=NULL,result=NULL
                      WHERE (source IS NOT NULL AND created<?) OR (result IS NOT NULL AND created<?)""",
                   (now - 3600, now - DAY))
        db.execute("DELETE FROM monthly_jobs WHERE reset<=?", (now,))
        db.execute("DELETE FROM jobs WHERE created<?", (now - 7 * DAY,))

    def status(self, owner, key):
        with self.transaction() as db:
            self.expire(db)
            row = db.execute("SELECT state,result FROM jobs WHERE owner=? AND id=?", (owner, key)).fetchone()
            if not row:
                raise HTTPException(404)
            return dict(state=row["state"], result=row["result"] and json.loads(row["result"]))

    def step(self, generate, verify):
        with self.transaction() as db:
            self.expire(db)
            row = db.execute("""SELECT * FROM jobs WHERE state IN ('preparing','generating','verifying')
                                ORDER BY created LIMIT 1""").fetchone()
            if not row:
                return False
            key = row["owner"], row["id"]
            if row["draft"] is None:
                # A previous worker disappeared with an outstanding request.
                # Its outcome is unknown, so never automatically replay it.
                if row["state"] == "generating" or row["attempts"] >= 2:
                    db.execute("UPDATE jobs SET state='failed',source=NULL WHERE owner=? AND id=?", key)
                    return True
                db.execute("UPDATE jobs SET state='generating',attempts=attempts+1 WHERE owner=? AND id=?", key)
        try:
            if row["draft"] is None:
                self.reserve_call()
                draft = generate(row["source"])
                with self.transaction() as db:
                    db.execute("""UPDATE jobs SET state='verifying',draft=?
                                  WHERE owner=? AND id=? AND state='generating'""", (draft, *key))
            else:
                result = verify(row["source"], row["draft"])
                with self.transaction() as db:
                    db.execute("""UPDATE jobs SET state='ready',source=NULL,draft=NULL,result=?
                                  WHERE owner=? AND id=? AND state='verifying'""", (result, *key))
        except Exception as error:
            # Provider exceptions may contain source text. Never persist or log them.
            if (row["draft"] is None and row["attempts"] == 0
                    and isinstance(error, HTTPException) and error.status_code == 502):
                with self.transaction() as db:
                    db.execute("""UPDATE jobs SET state='preparing'
                                  WHERE owner=? AND id=? AND state='generating'""", key)
                return True
            with self.transaction() as db:
                db.execute("""UPDATE jobs SET state='failed',source=NULL,draft=NULL
                              WHERE owner=? AND id=? AND source IS NOT NULL""", key)
        return True
