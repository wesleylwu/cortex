# Let generation continue after the browser closes

Once the backend has received the selected materials, it owns a persistent generation job so a student can close Chrome and return to the result. Save checkpoints and track usage per job so bounded retries can resume completed stages without counting the same work twice against a student's allowance.

This requires temporary processing storage and cleanup on completion, cancellation or expiry. A job that still needs browser access to collect a resource must wait for the student to reconnect.
