import { ErrorMessage, Field, Form, Formik } from 'formik';
import { toast } from 'react-hot-toast';
import { updateUserSchema } from '@/src/app/schemas/userSchemas';
import { useMyContext } from '@/src/context/UserInfoContext';
import { useUpdateUserMutation } from '@/src/lib/features/user/userSlice';
import { handleFormError } from '@/src/utils/handleFormError';

type ProfileName = { firstname: string; lastname: string };

export function UserSettings() {
  const { userInfo, setUserInfo } = useMyContext();
  const [updateUser] = useUpdateUserMutation();

  if (!userInfo) return null;

  const { _id, firstname, lastname, email } = userInfo;

  async function saveName(values: ProfileName) {
    const body = {
      id: _id,
      firstname: values.firstname.trim(),
      lastname: values.lastname.trim(),
    };
    const result = await updateUser(body);

    if (result.error && 'status' in result.error && result.error.status === 401) {
      const refreshed = await fetch('/api/user/post/refresh-token', { method: 'POST' });
      if (!refreshed.ok) {
        throw new Error('Your session has expired. Sign in again to save your changes.');
      }
      return updateUser(body).unwrap();
    }

    if (result.error) throw result.error;
    return result.data;
  }

  return (
    <section aria-labelledby="account-details" className="max-w-xl rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 id="account-details" className="mb-5 text-xl font-semibold text-gray-900">Account details</h2>
      <Formik
        key={_id}
        initialValues={{ firstname, lastname }}
        validationSchema={updateUserSchema}
        onSubmit={async (values, { resetForm }) => {
          try {
            const saved: ProfileName = await saveName(values);
            const names = { firstname: saved.firstname, lastname: saved.lastname };
            setUserInfo((previous) => previous?._id === _id ? { ...previous, ...names } : previous);
            resetForm({ values: names });
            toast.success('Profile updated.');
          } catch (error) {
            handleFormError(error);
          }
        }}
      >
        {({ dirty, errors, touched, isSubmitting }) => (
          <Form className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-firstname" className="mb-1 block text-sm font-medium">First name</label>
                <Field
                  id="profile-firstname"
                  name="firstname"
                  autoComplete="given-name"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(touched.firstname && errors.firstname)}
                  aria-describedby={touched.firstname && errors.firstname ? 'profile-firstname-error' : undefined}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
                <ErrorMessage name="firstname" component="p" id="profile-firstname-error" className="mt-1 text-sm text-red-700" />
              </div>
              <div>
                <label htmlFor="profile-lastname" className="mb-1 block text-sm font-medium">Last name</label>
                <Field
                  id="profile-lastname"
                  name="lastname"
                  autoComplete="family-name"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(touched.lastname && errors.lastname)}
                  aria-describedby={touched.lastname && errors.lastname ? 'profile-lastname-error' : undefined}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
                <ErrorMessage name="lastname" component="p" id="profile-lastname-error" className="mt-1 text-sm text-red-700" />
              </div>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Email</p>
              <p className="break-all text-gray-600">{email}</p>
            </div>
            <button
              type="submit"
              disabled={!dirty || isSubmitting}
              className="rounded-lg bg-(--element-bg) px-4 py-2 text-sm font-semibold text-white hover:bg-(--element-bg-hover) disabled:opacity-50"
            >
              {isSubmitting ? 'Saving…' : 'Save changes'}
            </button>
          </Form>
        )}
      </Formik>
    </section>
  );
}
