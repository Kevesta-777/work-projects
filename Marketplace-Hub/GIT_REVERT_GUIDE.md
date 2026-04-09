# How to Revert Retailer → Business Migration Changes

**If your developer doesn't like the changes, they can easily revert them!**

---

## 🔄 Reverting Options

### Option 1: Revert via GitHub (Easiest - No Local Commands)

1. **Go to the Pull Request** on GitHub
2. **Click "Close Pull Request"** - This prevents the merge
3. **Or if already merged:** Click "Revert" button on the PR
4. **GitHub will create a new PR** that undoes all changes

---

### Option 2: Revert via Git Commands (Local)

#### If NOT merged yet (just close the PR):
```bash
# Nothing to do - just don't merge the PR
# The changes stay in the feature branch and can be deleted
```

#### If already merged to main:
```bash
# Revert the entire commit
git checkout main
git pull origin main
git revert <commit-hash>  # Replace with actual commit hash
git push origin main
```

#### To completely remove the feature branch:
```bash
# Delete the branch locally
git branch -D feat/retailer-to-business-migration

# Delete the branch on GitHub
git push origin --delete feat/retailer-to-business-migration
```

---

### Option 3: Reset to Previous State (Destructive - Use Carefully)

**⚠️ WARNING: This will permanently delete the changes!**

```bash
# Find the commit before the migration
git log --oneline

# Reset to that commit (replace <commit-hash>)
git reset --hard <commit-hash>

# Force push (only if you're sure!)
git push origin main --force
```

---

## 📋 What Gets Reverted

If reverted, these changes will be undone:
- ✅ All file renames (business-* → retailer-*)
- ✅ All code changes (business → retailer)
- ✅ All API route changes (/business/* → /retailer/*)
- ✅ All documentation updates
- ✅ All legal text changes

**Note:** Database migration script will remain (but won't be run)

---

## ✅ Best Practice: Review Before Merging

**Recommended workflow:**
1. ✅ Changes pushed to feature branch
2. ✅ Create Pull Request
3. ✅ Developer reviews PR
4. ✅ If approved → Merge
5. ✅ If not approved → Close PR (no merge)

**This way nothing is merged until approved!**

---

## 🆘 Need Help?

If you need to revert:
1. Check the PR on GitHub
2. Use the "Revert" button if merged
3. Or close the PR if not merged yet
4. Contact CTO if you need assistance
