ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE langgraph_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE cross_dept_audit_log ENABLE ROW LEVEL SECURITY;

-- departments: org members only
CREATE POLICY "dept_org_member" ON departments FOR SELECT USING (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = current_setting('app.user_id', true)
      AND org_id = departments.org_id
  )
);

-- org_members: org admins can manage; org members see all members in org
CREATE POLICY "org_members_select" ON org_members FOR SELECT USING (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members om2
    WHERE om2.user_id = current_setting('app.user_id', true)
      AND om2.org_id = org_members.org_id
  )
);

CREATE POLICY "org_members_insert" ON org_members FOR INSERT WITH CHECK (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = current_setting('app.user_id', true)
      AND org_id = org_members.org_id
      AND role = 'admin'
  )
);

-- document_embeddings: hierarchical visibility
CREATE POLICY "hierarchical_read" ON document_embeddings FOR SELECT USING (
  org_id = current_setting('app.org_id', true)
  AND (
    EXISTS (
      SELECT 1 FROM org_members
      WHERE user_id = current_setting('app.user_id', true)
        AND org_id  = document_embeddings.org_id
        AND role    = 'admin'
    )
    OR visibility = 'org_wide'
    OR (
      visibility IN ('department', 'bi_accessible')
      AND EXISTS (
        SELECT 1 FROM org_members
        WHERE user_id = current_setting('app.user_id', true)
          AND org_id  = document_embeddings.org_id
          AND role    = 'member'
          AND dept_id = document_embeddings.dept_id
      )
    )
    OR (
      visibility = 'bi_accessible'
      AND EXISTS (
        SELECT 1 FROM org_members om
        JOIN bi_access_grants bg ON bg.user_id = om.user_id AND bg.org_id = om.org_id
          AND bg.is_active = true
          AND (bg.expires_at IS NULL OR bg.expires_at > now())
        WHERE om.user_id = current_setting('app.user_id', true)
          AND om.org_id  = document_embeddings.org_id
          AND om.role    = 'bi_analyst'
          AND om.dept_id = document_embeddings.dept_id
      )
    )
  )
);

CREATE POLICY "doc_emb_insert" ON document_embeddings FOR INSERT WITH CHECK (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = current_setting('app.user_id', true)
      AND org_id  = document_embeddings.org_id
      AND role    = 'admin'
  )
);

CREATE POLICY "doc_emb_delete" ON document_embeddings FOR DELETE USING (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = current_setting('app.user_id', true)
      AND org_id  = document_embeddings.org_id
      AND role    = 'admin'
  )
);

-- org_integrations: org admin only
CREATE POLICY "org_integrations_admin" ON org_integrations FOR ALL USING (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = current_setting('app.user_id', true)
      AND org_id  = org_integrations.org_id
      AND role    = 'admin'
  )
);

-- org_api_keys: org admin only
CREATE POLICY "org_api_keys_admin" ON org_api_keys FOR ALL USING (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = current_setting('app.user_id', true)
      AND org_id  = org_api_keys.org_id
      AND role    = 'admin'
  )
);

-- langgraph_checkpoints: owner only
CREATE POLICY "checkpoints_owner" ON langgraph_checkpoints FOR ALL USING (
  org_id  = current_setting('app.org_id', true)
  AND user_id = current_setting('app.user_id', true)
);

-- conversations: org user owns their threads, org admin sees all
CREATE POLICY "conversations_select" ON conversations FOR SELECT USING (
  org_id = current_setting('app.org_id', true)
  AND (
    user_id = current_setting('app.user_id', true)
    OR EXISTS (
      SELECT 1 FROM org_members
      WHERE user_id = current_setting('app.user_id', true)
        AND org_id  = conversations.org_id
        AND role    = 'admin'
    )
  )
);

CREATE POLICY "conversations_insert" ON conversations FOR INSERT WITH CHECK (
  org_id = current_setting('app.org_id', true)
  AND user_id = current_setting('app.user_id', true)
);

CREATE POLICY "conversations_update" ON conversations FOR UPDATE USING (
  org_id = current_setting('app.org_id', true)
  AND user_id = current_setting('app.user_id', true)
);

-- cross_dept_audit_log: insert-only for service role callers
CREATE POLICY "audit_insert_only" ON cross_dept_audit_log FOR INSERT WITH CHECK (
  org_id = current_setting('app.org_id', true)
);

-- pending_background_jobs: admin can manage all org jobs
CREATE POLICY "bg_jobs_select" ON pending_background_jobs FOR SELECT USING (
  org_id = current_setting('app.org_id', true)
  AND EXISTS (
    SELECT 1 FROM org_members
    WHERE user_id = current_setting('app.user_id', true)
      AND org_id  = pending_background_jobs.org_id
      AND role    = 'admin'
  )
);

CREATE POLICY "bg_jobs_insert" ON pending_background_jobs FOR INSERT WITH CHECK (
  org_id = current_setting('app.org_id', true)
);

CREATE POLICY "bg_jobs_update" ON pending_background_jobs FOR UPDATE USING (
  org_id = current_setting('app.org_id', true)
);

-- user_automations: user owns their automations, admin sees org
CREATE POLICY "automations_select" ON user_automations FOR SELECT USING (
  org_id = current_setting('app.org_id', true)
  AND (
    user_id = current_setting('app.user_id', true)
    OR EXISTS (
      SELECT 1 FROM org_members
      WHERE user_id = current_setting('app.user_id', true)
        AND org_id  = user_automations.org_id
        AND role    = 'admin'
    )
  )
);

CREATE POLICY "automations_insert" ON user_automations FOR INSERT WITH CHECK (
  org_id = current_setting('app.org_id', true)
  AND user_id = current_setting('app.user_id', true)
);

CREATE POLICY "automations_delete" ON user_automations FOR DELETE USING (
  org_id = current_setting('app.org_id', true)
  AND user_id = current_setting('app.user_id', true)
);
