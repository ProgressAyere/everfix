require('dotenv').config();
const supabase = require('./src/config/supabase');

async function syncUsersToAuth() {
  try {
    // Get all users from your custom table
    const { data: users, error } = await supabase
      .from('users')
      .select('email, full_name, role');

    if (error) {
      console.error('Error fetching users:', error);
      return;
    }

    console.log(`Found ${users.length} users to sync`);

    for (const user of users) {
      // Check if user already exists in auth
      const { data: authUsers } = await supabase.auth.admin.listUsers();
      const existsInAuth = authUsers.users.some(u => u.email === user.email);

      if (existsInAuth) {
        console.log(`✓ User ${user.email} already exists in auth`);
        continue;
      }

      // Create user in Supabase Auth with temporary password
      const tempPassword = Math.random().toString(36).slice(-12) + 'A1!';
      
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: user.email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          full_name: user.full_name,
          role: user.role
        }
      });

      if (authError) {
        console.error(`✗ Failed to create auth user for ${user.email}:`, authError.message);
      } else {
        console.log(`✓ Created auth user for ${user.email}`);
        
        // Send password reset email
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, {
          redirectTo: `${process.env.FRONTEND_URL}/reset-password`
        });

        if (resetError) {
          console.error(`✗ Failed to send reset email to ${user.email}:`, resetError.message);
        } else {
          console.log(`✓ Sent password reset email to ${user.email}`);
        }
      }
    }

    console.log('\nSync completed!');
  } catch (error) {
    console.error('Sync error:', error);
  }
}

syncUsersToAuth();
